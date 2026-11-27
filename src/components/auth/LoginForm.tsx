"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ShieldCheck, Users, Loader2, ArrowLeft, Zap } from "lucide-react";

export function LoginForm({ portal }: { portal: "admin" | "staff" }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const isAdmin = portal === "admin";

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, portal }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Sign in failed");
        return;
      }
      toast.success(`Welcome back, ${data.user.name}`);
      router.push(data.redirectTo || (isAdmin ? "/admin/dashboard" : "/staff/dashboard"));
      router.refresh();
    } catch {
      toast.error("Unable to connect to authentication service");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-gradient-to-br from-blue-50 via-white to-sky-50 px-4 py-12 relative overflow-hidden">
      <div className="absolute -top-32 right-0 h-96 w-96 rounded-full bg-blue-200/30 blur-3xl pointer-events-none" />
      <div className="absolute -bottom-32 left-0 h-96 w-96 rounded-full bg-sky-200/30 blur-3xl pointer-events-none" />
      <div className="w-full max-w-md relative z-10 space-y-5">
        <div className="flex items-center justify-between text-slate-600">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold hover:text-blue-700 transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Public Website
          </Link>
          <Link
            href={isAdmin ? "/staff/login" : "/admin/login"}
            className="text-xs font-semibold text-blue-600 hover:text-blue-700"
          >
            {isAdmin ? "Staff Portal →" : "Admin Console →"}
          </Link>
        </div>

        <Card className="border-blue-100/80 bg-white shadow-xl shadow-blue-900/5">
          <CardHeader className="space-y-2 pb-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600 text-white">
                {isAdmin ? <ShieldCheck className="h-5 w-5" /> : <Users className="h-5 w-5" />}
              </div>
              <div>
                <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-blue-600">
                  <Zap className="h-3.5 w-3.5" /> ND Electronics
                </div>
                <CardTitle className="text-xl">
                  {isAdmin ? "Super Admin Console" : "Staff Operations Portal"}
                </CardTitle>
              </div>
            </div>
            <CardDescription>
              {isAdmin
                ? "Sign in with your administrator or manager credentials to access CMS, CRM & Accounts."
                : "Sign in to manage your assigned leads, follow-ups, tasks, and authorized billing."}
            </CardDescription>
          </CardHeader>

          <CardContent>
            <form onSubmit={onSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="email">Work Email</Label>
                <Input
                  id="email"
                  type="email"
                  required
                  placeholder={isAdmin ? "admin@ndelectronics.in" : "sales@ndelectronics.in"}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="password">Password</Label>
                <Input
                  id="password"
                  type="password"
                  required
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>

              <Button type="submit" className="w-full" size="lg" disabled={loading}>
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" /> Authenticating...
                  </>
                ) : (
                  "Sign In"
                )}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
