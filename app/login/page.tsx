"use client";

import { useEffect, useState, useRef } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";

export default function LoginPage() {
  const [email, setEmail] = useState("test@example.com");
  const [password, setPassword] = useState("testpassword123");
  const [status, setStatus] = useState<"idle" | "loading" | "hung" | "success" | "error">("idle");
  const [message, setMessage] = useState("");
  const [elapsed, setElapsed] = useState(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Cleanup timer on unmount
  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setStatus("loading");
    setMessage("Calling signInWithPassword()...");
    setElapsed(0);

    const start = Date.now();
    timerRef.current = setInterval(() => {
      const ms = Date.now() - start;
      setElapsed(ms);
      if (ms > 5000) {
        setStatus((prev) => (prev === "loading" ? "hung" : prev));
      }
    }, 100);

    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (timerRef.current) clearInterval(timerRef.current);

      if (error) {
        setStatus("error");
        setMessage(`Auth error: ${error.message}`);
      } else {
        setStatus("success");
        setMessage("Signed in successfully!");
      }
    } catch (err) {
      if (timerRef.current) clearInterval(timerRef.current);
      setStatus("error");
      setMessage(`Error: ${err instanceof Error ? err.message : "Unknown error"}`);
    }
  }

  const seconds = (elapsed / 1000).toFixed(1);

  return (
    <div className="min-h-screen bg-background">
      <div className="mx-auto max-w-md px-4 py-12 space-y-6">
        <div className="flex items-center gap-2">
          <Link
            href="/"
            className="text-sm text-muted-foreground underline underline-offset-4 hover:text-foreground"
          >
            &larr; Back
          </Link>
        </div>

        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="text-lg">Sign In</CardTitle>
              {status === "hung" && <Badge variant="destructive">HUNG</Badge>}
              {status === "success" && (
                <Badge variant="outline" className="border-green-400 text-green-600">
                  Success
                </Badge>
              )}
            </div>
            <CardDescription>
              Uses{" "}
              <code className="text-xs bg-muted px-1 py-0.5 rounded">
                signInWithPassword()
              </code>{" "}
              &mdash; also deadlocks when the Web Lock is orphaned.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="password">Password</Label>
                <Input
                  id="password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </div>

              <Button
                type="submit"
                className="w-full"
                disabled={status === "loading" || status === "hung"}
              >
                {status === "loading" || status === "hung"
                  ? `Waiting... (${seconds}s)`
                  : "Sign In"}
              </Button>

              {message && (
                <p className="text-sm font-mono break-all">{message}</p>
              )}

              {status === "hung" && (
                <div className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-800 space-y-1">
                  <p className="font-semibold">
                    signInWithPassword() is deadlocked ({seconds}s)
                  </p>
                  <p>
                    The orphaned Web Lock from the home page&apos;s getUser() call is
                    blocking all subsequent auth operations.
                  </p>
                </div>
              )}
            </form>

            <div className="mt-4 text-xs text-muted-foreground space-y-1">
              <p>
                <strong>Tip:</strong> Create a test user in Supabase Studio
                (Authentication &rarr; Users &rarr; Add User) with the
                credentials above.
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
