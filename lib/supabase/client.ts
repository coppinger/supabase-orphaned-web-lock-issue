import { createBrowserClient } from "@supabase/ssr";

// =============================================================================
// BROWSER SUPABASE CLIENT — This is where the Web Locks deadlock originates.
//
// @supabase/ssr's createBrowserClient uses `navigator.locks.request()` internally
// to coordinate auth token storage across tabs. In React Strict Mode (dev only),
// components mount → unmount → remount. If the unmount interrupts a pending
// lock acquisition, the lock callback's AbortSignal fires — but the lock is
// already held and never released, creating an orphaned lock. All subsequent
// `navigator.locks.request()` calls for the same lock name queue forever.
//
// THE FIX (PR #2106): The Supabase team's fix adds `{ steal: true }` to the
// lock request, which forcibly takes the lock even if another holder exists.
//
// WORKAROUND: To verify the bug is lock-related, you can bypass the lock
// entirely by providing a custom `lock` option. Uncomment the block
// below and restart the dev server.
// =============================================================================

// -----------------------------------------------------------------------------
// ARTIFICIAL LATENCY — Simulates real-world network conditions.
//
// With a local Supabase instance, auth API requests complete in <10ms. This
// makes the race condition window too small for Strict Mode's double-mount to
// reliably orphan the lock. In production, Supabase API calls take 100-500ms+,
// giving the race condition a much larger window.
//
// Set to 0 to disable. Set to 500+ to reliably reproduce the deadlock.
// -----------------------------------------------------------------------------
const AUTH_LATENCY_MS = 500;

function createSlowFetch(): typeof globalThis.fetch {
  return async (input, init) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    if (AUTH_LATENCY_MS > 0 && url.includes("/auth/")) {
      await new Promise((r) => setTimeout(r, AUTH_LATENCY_MS));
    }
    return globalThis.fetch(input, init);
  };
}

let client: ReturnType<typeof createBrowserClient> | null = null;

export function createClient() {
  if (client) return client;

  client = createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      global: {
        fetch: createSlowFetch(),
      },
    }

    // -------------------------------------------------------------------------
    // WORKAROUND: Uncomment this block (and comment the options above) to
    // bypass Web Locks entirely. This proves the deadlock is caused by
    // navigator.locks, not a network issue. Restart the dev server after.
    // -------------------------------------------------------------------------
    // {
    //   auth: {
    //     lock: async <R>(
    //       _name: string,
    //       _acquireTimeout: number,
    //       fn: () => Promise<R>
    //     ): Promise<R> => {
    //       // No-op lock: just run the function directly.
    //       // This bypasses navigator.locks entirely.
    //       return fn();
    //     },
    //   },
    // }
  );

  return client;
}

// -----------------------------------------------------------------------------
// Utility: get the lock name Supabase uses for this project.
// The lock name is `lock:sb-<hostname-first-segment>-auth-token`.
// Used by the Lock Inspector's "Force Orphan" feature.
// -----------------------------------------------------------------------------
export function getSupabaseLockName(): string {
  const url = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL!);
  const projectRef = url.hostname.split(".")[0];
  return `lock:sb-${projectRef}-auth-token`;
}
