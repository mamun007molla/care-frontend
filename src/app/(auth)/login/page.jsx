"use client";
import { Heart, Loader2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import toast from "react-hot-toast";

import { Button, Card, CardBody, Field, Input } from "@/components/ui";
import { authAPI, errMsg } from "@/lib/api";
import useAuthStore from "@/lib/auth";


export default function LoginPage() {
  const router = useRouter();
  const setAuth = useAuthStore((s) => s.setAuth);

  const [form, setForm] = useState({ email: "", password: "" });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const { data } = await authAPI.login(form);
      setAuth(data.user, data.access_token);
      toast.success(`Welcome back, ${data.user.name.split(" ")[0]}`);
      router.replace("/dashboard");
    } catch (err) {
      setError(errMsg(err, "Login failed"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card className="overflow-hidden">
      <CardBody className="p-7">
        {/* Brand */}
        <div className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 rounded-xl bg-accent flex items-center justify-center">
            <Heart size={18} className="text-white dark:text-slate-900" />
          </div>
          <div>
            <h1 className="font-bold text-lg text-text">CareAI</h1>
            <p className="text-xs text-muted -mt-0.5">Elderly Monitoring System</p>
          </div>
        </div>

        <h2 className="text-xl font-semibold text-text mb-1">Sign in</h2>
        <p className="text-sm text-muted mb-5">Welcome back — log in to continue</p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <Field label="Email" htmlFor="email" required>
            <Input
              id="email" type="email" autoComplete="email" required
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              placeholder="you@example.com"
            />
          </Field>

          <Field label="Password" htmlFor="password" required>
            <Input
              id="password" type="password" autoComplete="current-password" required
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              placeholder="••••••••"
            />
          </Field>

          {error && (
            <div className="text-xs text-danger bg-danger/10 border border-danger/20
                            rounded-lg px-3 py-2">{error}</div>
          )}

          <Button type="submit" loading={loading} className="w-full" size="lg">
            {loading ? "Signing in…" : "Sign in"}
          </Button>
        </form>

        <p className="text-xs text-center text-muted mt-6">
          New here?{" "}
          <Link href="/register" className="text-accent font-medium hover:underline">
            Create an account
          </Link>
        </p>
      </CardBody>
    </Card>
  );
}
