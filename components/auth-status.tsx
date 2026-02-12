"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

type Status = "loading" | "hung" | "resolved" | "error";

export function AuthStatus() {
  const [status, setStatus] = useState<Status>("loading");
  const [elapsed, setElapsed] = useState(0);
  const [message, setMessage] = useState("Calling supabase.auth.getUser()...");
  const startTime = useRef(0);

  // Tick timer every 100ms
  useEffect(() => {
    startTime.current = Date.now();
    const interval = setInterval(() => {
      const ms = Date.now() - startTime.current;
      setElapsed(ms);

      // After 5 seconds of loading, mark as hung
      if (ms > 5000) {
        setStatus((prev) => (prev === "loading" ? "hung" : prev));
      }
    }, 100);

    return () => clearInterval(interval);
  }, []);

  // Call getUser() — this is the call that deadlocks
  useEffect(() => {
    async function fetchUser() {
      try {
        const supabase = createClient();
        const { data, error } = await supabase.auth.getUser();
        if (error) {
          setStatus("resolved");
          setMessage(`getUser() resolved (no session): ${error.message}`);
        } else if (data.user) {
          setStatus("resolved");
          setMessage(`getUser() resolved. Logged in as: ${data.user.email}`);
        } else {
          setStatus("resolved");
          setMessage("getUser() resolved. No user session.");
        }
      } catch (err) {
        setStatus("error");
        setMessage(
          `getUser() threw: ${err instanceof Error ? err.message : "Unknown error"}`
        );
      }
    }
    fetchUser();
  }, []);

  const seconds = (elapsed / 1000).toFixed(1);
  const progressPercent = Math.min((elapsed / 10000) * 100, 100);

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg">Auth Status</CardTitle>
          <StatusBadge status={status} />
        </div>
        <CardDescription>
          Calls <code className="text-xs bg-muted px-1 py-0.5 rounded">supabase.auth.getUser()</code> on mount
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-2">
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Elapsed</span>
            <span className="font-mono font-medium">{seconds}s</span>
          </div>

          {/* Progress bar */}
          <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-100 ${
                status === "resolved"
                  ? "bg-green-500"
                  : status === "hung"
                  ? "bg-red-500"
                  : "bg-yellow-500"
              }`}
              style={{ width: `${status === "resolved" ? 100 : progressPercent}%` }}
            />
          </div>
        </div>

        <p className="text-sm font-mono break-all">{message}</p>

        {status === "hung" && (
          <div className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-800 space-y-2">
            <p className="font-semibold">
              Deadlock detected — getUser() has been pending for {seconds}s
            </p>
            <p>
              React Strict Mode&apos;s double-mount created an orphaned Web Lock.
              All subsequent lock requests are queued forever.
            </p>
            <p className="text-xs text-red-600">
              Use the Lock Inspector below to confirm, or see{" "}
              <code>lib/supabase/client.ts</code> for the workaround.
            </p>
          </div>
        )}

        {status === "resolved" && (
          <div className="flex gap-2">
            <Button asChild variant="outline" size="sm">
              <Link href="/login">Go to Login</Link>
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function StatusBadge({ status }: { status: Status }) {
  switch (status) {
    case "loading":
      return (
        <Badge variant="outline" className="border-yellow-400 text-yellow-600">
          Loading...
        </Badge>
      );
    case "hung":
      return (
        <Badge variant="destructive">
          HUNG
        </Badge>
      );
    case "resolved":
      return (
        <Badge variant="outline" className="border-green-400 text-green-600">
          Resolved
        </Badge>
      );
    case "error":
      return (
        <Badge variant="destructive">
          Error
        </Badge>
      );
  }
}
