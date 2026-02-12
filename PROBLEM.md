Summary: Supabase Auth Web Locks Deadlock Issue
The Problem
The @supabase/ssr browser client uses the browser's Web Locks API (navigator.locks) to serialize auth operations (token refresh, getUser(), signInWithOtp(), etc.). When React Strict Mode's double-mount cycle (mount → unmount → remount) interrupts an in-progress lock acquisition, the lock gets orphaned — it's held but never released. All subsequent auth calls queue behind the dead lock and hang indefinitely.

The symptom is that auth methods like getUser(), getSession(), and signInWithOtp() never resolve. No network requests are made — the client is stuck waiting internally for the Web Lock. You can verify this by running navigator.locks.query() in the browser console and seeing a held lock with pending requests queued behind it.

How It Manifests in This Project
This project is Next.js 16 + React 19 + @supabase/ssr 0.8.0 + @supabase/supabase-js 2.95.3. The issue was encountered in two places:

Onboarding form hang (commit 4e94af4): The browser Supabase client silently hung on getSession() during token retrieval when trying to make authenticated requests. The workaround was to route profile updates through a server API endpoint (/api/member/update-profile) instead of using the browser client directly.

Auth hooks calling getUser() (commit bfed2ae): Both useAdminAuth and useMemberAuth hooks call supabase.auth.getUser() in a useEffect. Under Strict Mode, the first mount acquires the lock, the unmount orphans it, and the remount's getUser() hangs forever.

The Workaround Applied
In src/lib/supabase/client.ts, the browser client bypasses navigator.locks entirely:

ts
createBrowserClient(url, key, {
  auth: {
    lock: async <R>(_name: string, _acquireTimeout: number, fn: () => Promise<R>): Promise<R> => {
      return await fn();
    },
  },
});
This is safe because server-side session refresh (via the proxy/middleware calling getUser()) runs in Node.js where navigator.locks doesn't exist anyway, so cross-tab token refresh safety is preserved where it matters.

What the Example Project Needs
Based on the Supabase team's request from @mandarini, here's what the reproduction repo should contain:

Minimal Next.js app — create-next-app with App Router (Next.js 15 or 16, either works since both enable React Strict Mode by default)

@supabase/ssr browser client — standard createBrowserClient setup, without the custom lock workaround

A client component that calls supabase.auth.getUser() in a useEffect — this is the simplest reproduction path:

tsx
"use client";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
export default function Page() {
  const [status, setStatus] = useState("loading...");
  const supabase = createClient();
  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      setStatus(data.user ? `Logged in as ${data.user.email}` : "Not logged in");
    });
  }, [supabase]);
  return <div>{status}</div>;
}
A login page using signInWithOtp (magic link) or signInWithPassword — to demonstrate that the hang also blocks sign-in operations after the lock gets orphaned

React Strict Mode enabled (it's on by default in Next.js dev) — this is the trigger. The double-mount orphans the lock.

Instructions in the README explaining:

Run npm run dev, navigate to the page with the getUser() call
Observe the page may work initially, but on navigation or after Strict Mode's remount, auth calls hang
Verify with navigator.locks.query() in the console — shows a held lock with pending requests
Show that adding the lock: async (_name, _acquireTimeout, fn) => fn() workaround to the browser client config resolves the hang
Optionally: show that disabling Strict Mode in next.config.ts (reactStrictMode: false) also avoids the issue, confirming the root cause
A Supabase project — can be local (supabase init && supabase start) or a free cloud project. The specific tables/schema don't matter; the issue is purely in the auth client's lock mechanism, not in any database operations.

Related Issues
supabase/supabase-js#2111 — Your original issue report
supabase/supabase-js#2013 — Same deadlock reported by another user (React + Vite, signInWithPassword hangs after successful 200 OK response)
The comment from @mandarini (Supabase contributor) asking for the reproduction repo is at:
