# Supabase Web Locks Deadlock — Minimal Reproduction

Minimal reproduction of **orphaned Web Locks** causing `@supabase/ssr`'s browser client to deadlock in React Strict Mode.

**Issue:** [supabase/supabase-js#2111](https://github.com/supabase/supabase-js/issues/2111)
**Fix PR:** [supabase/auth-js#2106](https://github.com/supabase/auth-js/pull/2106) (adds `{ steal: true }` to `navigator.locks.request()`)

## The Bug

`@supabase/ssr`'s `createBrowserClient` uses `navigator.locks.request()` to coordinate auth token storage across tabs. In React Strict Mode (enabled by default in Next.js dev), components mount → unmount → remount. When the unmount interrupts a pending lock acquisition, the lock is held but never released — creating an **orphaned lock**. All subsequent `navigator.locks.request()` calls for the same lock name queue forever, deadlocking every auth operation (`getUser()`, `signInWithPassword()`, etc.).

## Quick Start

### 1. Clone and install

```bash
git clone <this-repo>
cd supabase-orphaned-web-locks-issue
npm install
```

### 2. Start local Supabase

```bash
npx supabase start
```

This will print your local credentials. Copy the `API URL` and `anon key`.

### 3. Configure environment

```bash
cp .env.example .env.local
```

Edit `.env.local` with the values from `supabase start`:

```
NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321
NEXT_PUBLIC_SUPABASE_ANON_KEY=<your-anon-key>
```

### 4. (Optional) Create a test user

Open Supabase Studio at `http://127.0.0.1:54323`, go to **Authentication → Users → Add User**, and create a user with:
- Email: `test@example.com`
- Password: `testpassword123`

### 5. Run the dev server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Reproducing the Bug

### Method 1: Force the orphaned lock (guaranteed)

1. Open `http://localhost:3000` in your browser
2. Wait for Auth Status to resolve (the initial `getUser()` completes)
3. Click **"Force Orphan Lock"** in the Lock Inspector — this acquires Supabase's auth lock and never releases it, simulating exactly what happens when Strict Mode's double-mount interrupts lock acquisition
4. Click **"Check Lock Status"** to see the held lock
5. Navigate to `/login` and try to sign in — it hangs forever because all auth operations queue behind the orphaned lock
6. **Reload the page** to release the lock and reset

### Method 2: Natural reproduction via Strict Mode race condition

The bug is timing-dependent — React Strict Mode's mount→unmount→remount must interrupt `navigator.locks.request()` at the right moment. In production with network latency this happens reliably; locally the race window is very small.

To widen the window, `lib/supabase/client.ts` includes an `AUTH_LATENCY_MS` constant (default: 500ms) that adds artificial delay to auth API requests. With this enabled:

1. Open `http://localhost:3000`
2. The Auth Status card shows a timer counting up
3. Try refreshing the page several times — the race condition may trigger
4. When it hits, the timer passes 5s and the status turns **red** showing **HUNG**
5. Click **"Check Lock Status"** to confirm the orphaned lock

Set `AUTH_LATENCY_MS = 0` to disable the artificial delay.

## Verifying the Workaround

1. Open `lib/supabase/client.ts`
2. Uncomment the `auth.lock` workaround block (and comment out the `global.fetch` block)
3. Restart the dev server (`npm run dev`)
4. The page now resolves instantly — `getUser()` completes, and login works

This workaround bypasses `navigator.locks` entirely, proving the deadlock is lock-related.

## Confirming the Root Cause (React Strict Mode)

1. Open `next.config.ts` and add `reactStrictMode: false`:
   ```ts
   const nextConfig: NextConfig = {
     reactStrictMode: false,
   };
   ```
2. Re-comment the workaround in `lib/supabase/client.ts`
3. Restart the dev server
4. The bug disappears — because without Strict Mode's double-mount, the lock is never orphaned

## Tech Stack

- **Next.js 16** (App Router) + **React 19**
- **@supabase/ssr** + **@supabase/supabase-js**
- **shadcn/ui** for UI components
- **Supabase CLI** for local development

## Related

- [supabase/supabase-js#2111](https://github.com/supabase/supabase-js/issues/2111) — Bug report
- [supabase/auth-js#2106](https://github.com/supabase/auth-js/pull/2106) — Fix PR (`{ steal: true }`)
- [MDN Web Locks API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Locks_API)
