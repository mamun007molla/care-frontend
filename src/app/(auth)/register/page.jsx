"use client";
import { Heart, Stethoscope, User, Users } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import toast from "react-hot-toast";

import { Button, Card, CardBody, Field, Input } from "@/components/ui";
import { authAPI, errMsg } from "@/lib/api";
import useAuthStore from "@/lib/auth";
import { cn } from "@/lib/utils";


const ROLES = [
  { value: "ELDERLY", label: "Patient",       desc: "I'm the patient",        icon: User       },
  { value: "FAMILY",  label: "Family member", desc: "Looking after a patient", icon: Users      },
  { value: "DOCTOR",  label: "Doctor",        desc: "I'm a physician",         icon: Stethoscope },
];


export default function RegisterPage() {
  const router = useRouter();
  const setAuth = useAuthStore((s) => s.setAuth);

  const [form, setForm] = useState({
    name: "", email: "", phone: "", password: "",
    role: "ELDERLY", specialty: "", license_no: "",
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const upd = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setError(null);

    // Phone validation — match backend regex exactly
    if (form.phone && !/^01[3-9]\d{8}$/.test(form.phone)) {
      setError("Phone number must be 11 digits starting with 01 (e.g. 01712345678)");
      return;
    }

    setLoading(true);
    try {
      const payload = { ...form };
      if (!payload.phone) delete payload.phone;  // empty string -> omit
      if (form.role !== "DOCTOR") {
        delete payload.specialty;
        delete payload.license_no;
      }
      const { data } = await authAPI.register(payload);
      setAuth(data.user, data.access_token);
      toast.success(`Welcome, ${data.user.name.split(" ")[0]}!`);
      router.replace("/dashboard");
    } catch (err) {
      setError(errMsg(err, "Registration failed"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card>
      <CardBody className="p-7">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 rounded-xl bg-accent flex items-center justify-center">
            <Heart size={18} className="text-white dark:text-slate-900" />
          </div>
          <div>
            <h1 className="font-bold text-lg text-text">Create account</h1>
            <p className="text-xs text-muted -mt-0.5">Start using CareAI in seconds</p>
          </div>
        </div>

        <form onSubmit={submit} className="space-y-4">
          {/* Role picker */}
          <div>
            <p className="text-xs font-medium text-muted uppercase tracking-wider mb-2">
              I am a…
            </p>
            <div className="grid grid-cols-3 gap-2">
              {ROLES.map((r) => {
                const active = form.role === r.value;
                const I = r.icon;
                return (
                  <button
                    type="button" key={r.value}
                    onClick={() => setForm({ ...form, role: r.value })}
                    className={cn(
                      "p-3 rounded-xl border text-left transition-all",
                      "flex flex-col items-start gap-1.5",
                      active
                        ? "border-accent bg-accent/5 ring-2 ring-accent/20"
                        : "border-border bg-surface hover:border-accent/40"
                    )}
                  >
                    <I size={18} className={active ? "text-accent" : "text-muted"} />
                    <span className={cn("text-xs font-semibold", active ? "text-accent" : "text-text")}>
                      {r.label}
                    </span>
                    <span className="text-[10px] text-muted leading-tight">{r.desc}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <Field label="Full name" htmlFor="name" required>
            <Input id="name" required value={form.name} onChange={upd("name")} placeholder="John Doe" />
          </Field>

          <div className="grid grid-cols-2 gap-3">
            <Field label="Email" htmlFor="email" required>
              <Input id="email" type="email" required value={form.email} onChange={upd("email")} placeholder="you@example.com" />
            </Field>
            <Field label="Phone" htmlFor="phone" hint="11 digits, e.g. 01712345678">
              <Input
                id="phone"
                type="tel"
                value={form.phone}
                onChange={(e) => {
                  // Auto-strip non-digits as user types — friendlier than rejecting
                  const digits = e.target.value.replace(/\D/g, "").slice(0, 11);
                  setForm({ ...form, phone: digits });
                }}
                pattern="01[3-9][0-9]{8}"
                maxLength={11}
                placeholder="01712345678"
                title="Bangladesh number: 11 digits starting with 013-019"
              />
            </Field>
          </div>

          <Field label="Password" htmlFor="password" required hint="Min 6 characters">
            <Input id="password" type="password" required minLength={6}
                   value={form.password} onChange={upd("password")} placeholder="••••••••" />
          </Field>

          {form.role === "DOCTOR" && (
            <div className="grid grid-cols-2 gap-3 pt-2 border-t border-border animate-fade-in">
              <Field label="Specialty" htmlFor="specialty">
                <Input id="specialty" value={form.specialty} onChange={upd("specialty")} placeholder="Geriatrics" />
              </Field>
              <Field label="License No." htmlFor="license_no">
                <Input id="license_no" value={form.license_no} onChange={upd("license_no")} placeholder="BMDC-12345" />
              </Field>
            </div>
          )}

          {error && (
            <div className="text-xs text-danger bg-danger/10 border border-danger/20
                            rounded-lg px-3 py-2">{error}</div>
          )}

          <Button type="submit" loading={loading} className="w-full" size="lg">
            {loading ? "Creating account…" : "Create account"}
          </Button>
        </form>

        <p className="text-xs text-center text-muted mt-5">
          Already have an account?{" "}
          <Link href="/login" className="text-accent font-medium hover:underline">
            Sign in
          </Link>
        </p>
      </CardBody>
    </Card>
  );
}
