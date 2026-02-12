"use client";

import { useState } from "react";
import { getSupabaseLockName } from "@/lib/supabase/client";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

interface LockInfo {
  name: string;
  mode: string;
  clientId: string;
}

interface LockState {
  held: LockInfo[];
  pending: LockInfo[];
}

export function LockInspector() {
  const [locks, setLocks] = useState<LockState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [deadlockDetected, setDeadlockDetected] = useState(false);
  const [orphanForced, setOrphanForced] = useState(false);

  async function queryLocks() {
    try {
      if (!navigator.locks) {
        setError("navigator.locks is not available in this browser.");
        return;
      }

      const snapshot = await navigator.locks.query();

      const held = (snapshot.held ?? []).map((l) => ({
        name: l.name ?? "(unnamed)",
        mode: l.mode ?? "unknown",
        clientId: l.clientId ?? "unknown",
      }));

      const pending = (snapshot.pending ?? []).map((l) => ({
        name: l.name ?? "(unnamed)",
        mode: l.mode ?? "unknown",
        clientId: l.clientId ?? "unknown",
      }));

      setLocks({ held, pending });
      setError(null);

      // Detect deadlock: a Supabase lock is held AND there are pending requests for it
      const supabaseHeld = held.filter((l) => l.name.startsWith("lock:sb-"));
      const supabasePending = pending.filter((l) =>
        l.name.startsWith("lock:sb-")
      );
      setDeadlockDetected(
        supabaseHeld.length > 0 && supabasePending.length > 0
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to query locks");
    }
  }

  function forceOrphanLock() {
    const lockName = getSupabaseLockName();
    // Acquire the lock and NEVER release it — simulating the orphaned lock
    // that React Strict Mode's double-mount creates. The callback returns a
    // promise that never resolves, so the lock is held forever.
    navigator.locks.request(lockName, { mode: "exclusive" }, () => {
      setOrphanForced(true);
      // Return a promise that never resolves — the lock is held forever
      return new Promise<void>(() => {});
    });
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg">Web Lock Inspector</CardTitle>
          {deadlockDetected && (
            <Badge variant="destructive">DEADLOCK DETECTED</Badge>
          )}
        </div>
        <CardDescription>
          Queries{" "}
          <code className="text-xs bg-muted px-1 py-0.5 rounded">
            navigator.locks.query()
          </code>{" "}
          to inspect browser lock state
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap gap-2">
          <Button onClick={queryLocks} variant="outline" size="sm">
            Check Lock Status
          </Button>
          <Button
            onClick={forceOrphanLock}
            variant="destructive"
            size="sm"
            disabled={orphanForced}
          >
            {orphanForced ? "Lock Orphaned" : "Force Orphan Lock"}
          </Button>
        </div>

        {!orphanForced && (
          <p className="text-xs text-muted-foreground">
            <strong>Force Orphan Lock</strong> acquires Supabase&apos;s auth lock and
            never releases it — exactly what happens when Strict Mode&apos;s
            double-mount interrupts lock acquisition. After forcing, navigate to{" "}
            <code className="bg-muted px-1 rounded">/login</code> and try to
            sign in to see the deadlock. Reload the page to reset.
          </p>
        )}

        {error && (
          <p className="text-sm text-destructive">{error}</p>
        )}

        {orphanForced && (
          <div className="rounded-md border border-yellow-200 bg-yellow-50 p-3 text-sm text-yellow-800 space-y-1">
            <p className="font-semibold">
              Lock orphaned manually.
            </p>
            <p>
              The <code className="bg-yellow-100 px-1 rounded">{getSupabaseLockName()}</code>{" "}
              lock is now held and will never be released. All subsequent Supabase
              auth operations will queue behind it and hang indefinitely.
              Click &quot;Check Lock Status&quot; to verify, then try navigating to{" "}
              <code className="bg-yellow-100 px-1 rounded">/login</code>.
            </p>
            <p className="text-xs">Reload the page to release the lock and reset.</p>
          </div>
        )}

        {deadlockDetected && (
          <div className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-800 space-y-1">
            <p className="font-semibold">
              Orphaned Supabase Web Lock detected!
            </p>
            <p>
              A <code className="bg-red-100 px-1 rounded">lock:sb-*-auth-token</code>{" "}
              lock is held with pending requests queued behind it. This is the
              deadlock caused by React Strict Mode&apos;s double-mount interrupting
              the lock acquisition.
            </p>
          </div>
        )}

        {locks && (
          <div className="space-y-3">
            <LockTable title="Held Locks" locks={locks.held} />
            <LockTable title="Pending Locks" locks={locks.pending} />
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function LockTable({ title, locks }: { title: string; locks: LockInfo[] }) {
  return (
    <div>
      <h4 className="text-sm font-medium mb-1">
        {title}{" "}
        <span className="text-muted-foreground">({locks.length})</span>
      </h4>
      {locks.length === 0 ? (
        <p className="text-xs text-muted-foreground">None</p>
      ) : (
        <div className="rounded border overflow-hidden">
          <table className="w-full text-xs">
            <thead>
              <tr className="bg-muted">
                <th className="text-left p-2 font-medium">Name</th>
                <th className="text-left p-2 font-medium">Mode</th>
                <th className="text-left p-2 font-medium">Client ID</th>
              </tr>
            </thead>
            <tbody>
              {locks.map((lock, i) => (
                <tr key={i} className="border-t">
                  <td className="p-2 font-mono break-all">{lock.name}</td>
                  <td className="p-2">{lock.mode}</td>
                  <td className="p-2 font-mono">{lock.clientId}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
