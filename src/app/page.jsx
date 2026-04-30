"use client";
import {
  Activity, AlertCircle, ArrowRight, Brain, Heart, Lock, MessageCircle,
  Pill, Shield, Sparkles, Stethoscope, Users, Zap,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui";


export default function LandingPage() {
  const router = useRouter();
  const [authChecked, setAuthChecked] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const token = localStorage.getItem("careai_token");
    if (token) {
      router.replace("/dashboard");
    } else {
      setAuthChecked(true);
    }
  }, [router]);

  if (!authChecked) {
    return <div className="min-h-screen bg-bg" />;
  }

  return (
    <div className="min-h-screen bg-bg">
      <nav className="border-b border-border bg-surface/80 backdrop-blur-sm sticky top-0 z-50">
        <div className="max-w-6xl mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-accent flex items-center justify-center">
              <Heart size={16} className="text-white" />
            </div>
            <span className="font-bold text-text">CareAI</span>
          </div>
          <div className="flex items-center gap-2">
            <Link href="/login">
              <Button variant="ghost" size="sm">Log in</Button>
            </Link>
            <Link href="/register">
              <Button size="sm">Get Started</Button>
            </Link>
          </div>
        </div>
      </nav>

      <section className="max-w-6xl mx-auto px-4 py-16 md:py-24 text-center">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-accent/10 text-accent text-xs font-medium mb-6">
          <Sparkles size={12} />
          AI-powered elderly care
        </div>
        <h1 className="text-4xl md:text-5xl font-bold text-text mb-4 leading-tight">
          Bring peace of mind to <span className="text-accent">elderly care</span>
        </h1>
        <p className="text-lg text-muted max-w-2xl mx-auto mb-8">
          CareAI connects elderly patients, family members, and doctors on a single secure platform —
          with AI-driven monitoring, instant emergency alerts, and 24/7 health insights.
        </p>
        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <Link href="/register">
            <Button size="lg">
              Start free <ArrowRight size={16} />
            </Button>
          </Link>
          <Link href="/login">
            <Button size="lg" variant="ghost">
              I already have an account
            </Button>
          </Link>
        </div>
      </section>

      <section className="max-w-6xl mx-auto px-4 py-12 grid grid-cols-1 md:grid-cols-3 gap-6">
        <ValueCard icon={Shield} color="text-success"
          title="Privacy by design"
          desc="Mental health and personal data stay private. Strict role-based access control protects sensitive information." />
        <ValueCard icon={Zap} color="text-warn"
          title="Instant emergency alerts"
          desc="One-tap SOS triggers in-app, browser, email, and SMS alerts to all linked contacts simultaneously." />
        <ValueCard icon={Sparkles} color="text-accent"
          title="AI you can trust"
          desc="Local-first AI with cloud fallback. Bilingual (English + Bangla) responses. Decision support, not replacement." />
      </section>

      <section className="bg-surface2/50 py-16">
        <div className="max-w-6xl mx-auto px-4">
          <h2 className="text-2xl md:text-3xl font-bold text-text text-center mb-2">
            Everything elderly care needs
          </h2>
          <p className="text-muted text-center mb-10">Five integrated modules. One platform.</p>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <FeatureCard icon={Activity} title="Physical Monitoring"
              items={["Activity tracking with fall detection", "AI medication verification", "Routine schedules with voice reminders"]} />
            <FeatureCard icon={Stethoscope} title="Health Management"
              items={["Visit records & prescriptions", "AI prescription summaries", "Meals & nutrition tracking"]} />
            <FeatureCard icon={Brain} title="Mental Health"
              items={["Mood tracker with AI insights", "Private AI companion chat", "Personalized wellness tips"]} />
            <FeatureCard icon={Pill} title="AI Medical Tools"
              items={["Disease diagnosis from images", "Medical report summarizer", "Medical visual Q&A"]} />
            <FeatureCard icon={AlertCircle} title="Emergency & Family"
              items={["One-tap SOS button", "Daily auto-generated digests", "Group caregiver chat"]} />
            <FeatureCard icon={Lock} title="Privacy & Security"
              items={["Role-based access control", "Audit trail on all changes", "Mental health stays patient-only"]} />
          </div>
        </div>
      </section>

      <section className="max-w-6xl mx-auto px-4 py-16">
        <h2 className="text-2xl md:text-3xl font-bold text-text text-center mb-2">
          Built for everyone in the care circle
        </h2>
        <p className="text-muted text-center mb-10">A tailored experience for each role.</p>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <RoleCard icon={Heart} color="text-danger"
            title="Elderly Patients" iconBg="bg-danger/10"
            items={["Log daily activities, mood, and meals", "Verify medications with AI", "Private mental health chat"]} />
          <RoleCard icon={Users} color="text-info"
            title="Family Members" iconBg="bg-info/10"
            items={["Receive daily auto-digests", "Get instant emergency alerts", "Group chat with caregivers"]} />
          <RoleCard icon={Stethoscope} color="text-accent"
            title="Doctors" iconBg="bg-accent/10"
            items={["Manage multiple patients", "AI-assisted clinical tools", "Record visits & diagnoses"]} />
        </div>
      </section>

      <section className="max-w-4xl mx-auto px-4 py-16 text-center">
        <div className="bg-gradient-to-br from-accent/10 via-info/5 to-warn/5 rounded-3xl p-8 md:p-12 border border-accent/20">
          <h2 className="text-2xl md:text-3xl font-bold text-text mb-3">
            Get started in two minutes
          </h2>
          <p className="text-muted mb-6 max-w-xl mx-auto">
            Free to use. No credit card required. Connect your family doctor and start tracking today.
          </p>
          <Link href="/register">
            <Button size="lg">
              Create your account <ArrowRight size={16} />
            </Button>
          </Link>
        </div>
      </section>

      <footer className="border-t border-border py-8">
        <div className="max-w-6xl mx-auto px-4 flex flex-col md:flex-row items-center justify-between gap-4 text-sm text-muted">
          <div className="flex items-center gap-2">
            <Heart size={14} className="text-accent" />
            <span>CareAI © 2026 · Built with care</span>
          </div>
          <div className="flex items-center gap-4">
            <Link href="/login" className="hover:text-text">Log in</Link>
            <Link href="/register" className="hover:text-text">Register</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}


function ValueCard({ icon: Icon, color, title, desc }) {
  return (
    <div className="text-center px-4">
      <div className={`inline-flex w-12 h-12 rounded-xl items-center justify-center bg-surface2 mb-3 ${color}`}>
        <Icon size={22} />
      </div>
      <h3 className="font-semibold text-text mb-1.5">{title}</h3>
      <p className="text-sm text-muted leading-relaxed">{desc}</p>
    </div>
  );
}


function FeatureCard({ icon: Icon, title, items }) {
  return (
    <div className="bg-surface rounded-2xl p-5 border border-border">
      <div className="w-10 h-10 rounded-xl bg-accent/10 text-accent flex items-center justify-center mb-3">
        <Icon size={18} />
      </div>
      <h3 className="font-semibold text-text mb-2">{title}</h3>
      <ul className="space-y-1.5">
        {items.map((item, i) => (
          <li key={i} className="text-sm text-muted flex items-start gap-2">
            <span className="text-accent mt-0.5">•</span>
            <span>{item}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}


function RoleCard({ icon: Icon, color, iconBg, title, items }) {
  return (
    <div className="bg-surface rounded-2xl p-6 border border-border">
      <div className={`w-12 h-12 rounded-2xl ${iconBg} ${color} flex items-center justify-center mb-3`}>
        <Icon size={22} />
      </div>
      <h3 className="font-semibold text-text mb-3">{title}</h3>
      <ul className="space-y-2">
        {items.map((item, i) => (
          <li key={i} className="text-sm text-muted flex items-start gap-2">
            <span className={`mt-0.5 ${color}`}>✓</span>
            <span>{item}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
