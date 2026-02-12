import { AuthStatus } from "@/components/auth-status";
import { LockInspector } from "@/components/lock-inspector";

export default function Home() {
  return (
    <div className="min-h-screen bg-background">
      <div className="mx-auto max-w-2xl px-4 py-12 space-y-8">
        <header className="space-y-2">
          <h1 className="text-2xl font-bold tracking-tight">
            Supabase Web Locks Deadlock
          </h1>
          <p className="text-sm text-muted-foreground">
            Minimal reproduction of{" "}
            <a
              href="https://github.com/supabase/supabase-js/issues/2111"
              target="_blank"
              rel="noopener noreferrer"
              className="underline underline-offset-4 hover:text-foreground"
            >
              supabase/supabase-js#2111
            </a>
            {" "}&mdash; orphaned Web Locks from React Strict Mode&apos;s double-mount
            cause <code className="text-xs bg-muted px-1 py-0.5 rounded">getUser()</code> to
            deadlock.
          </p>
        </header>

        <AuthStatus />

        <LockInspector />

        <footer className="text-xs text-muted-foreground space-y-1 pt-4 border-t">
          <p>
            <strong>Reproduce instantly:</strong> Click &quot;Force Orphan Lock&quot; above, then
            navigate to <code className="bg-muted px-1 py-0.5 rounded">/login</code> &mdash;
            sign-in will hang forever.
          </p>
          <p>
            <strong>Natural reproduction:</strong> The artificial latency in{" "}
            <code className="bg-muted px-1 py-0.5 rounded">lib/supabase/client.ts</code>{" "}
            (<code className="bg-muted px-1 py-0.5 rounded">AUTH_LATENCY_MS</code>)
            widens the race window. Try refreshing several times.
          </p>
          <p>
            <strong>Workaround:</strong> Uncomment the lock bypass in{" "}
            <code className="bg-muted px-1 py-0.5 rounded">lib/supabase/client.ts</code>{" "}
            and restart the dev server.
          </p>
          <p>
            <strong>Confirm root cause:</strong> Set{" "}
            <code className="bg-muted px-1 py-0.5 rounded">reactStrictMode: false</code>{" "}
            in <code className="bg-muted px-1 py-0.5 rounded">next.config.ts</code>{" "}
            and restart &mdash; the bug disappears.
          </p>
        </footer>
      </div>
    </div>
  );
}
