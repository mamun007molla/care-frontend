"use client";
import {
  Activity, AlarmClock, Brain, CalendarClock, ClipboardList, FileSearch,
  FileText, Heart, LayoutDashboard, LogOut, MessageCircle, MessageSquare,
  Microscope, Newspaper, Pill, Settings, Siren, Sparkles, Stethoscope,
  User, Users, Utensils, X,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";

import { Badge } from "@/components/ui";
import useAuthStore from "@/lib/auth";
import { cn } from "@/lib/utils";


// Module 1 nav items — easily extended for M2/M3 later.
const NAV_PHYSICAL = [
  { href: "/physical/activity-tracker",     label: "Activity Tracker",     icon: Activity,       ai: true,  roles: ["ELDERLY", "FAMILY", "DOCTOR"] },
  { href: "/physical/medication-verify",    label: "Medication Verify",    icon: Pill,           ai: true,  roles: ["ELDERLY", "FAMILY", "DOCTOR"] },
  { href: "/physical/medication-reminder",  label: "Medication Reminder",  icon: AlarmClock,     ai: false, roles: ["ELDERLY", "FAMILY", "DOCTOR"] },
  { href: "/physical/activity-log",         label: "Activity Log",         icon: ClipboardList,  ai: false, roles: ["ELDERLY", "FAMILY", "DOCTOR"] },
  { href: "/physical/routine-schedule",     label: "Routine Schedule",     icon: CalendarClock,  ai: false, roles: ["ELDERLY", "FAMILY", "DOCTOR"] },
];

// Module 2 — Health Management
const NAV_HEALTH = [
  { href: "/health/visits",        label: "Visits & Records",       icon: FileText,  ai: false, roles: ["ELDERLY", "FAMILY", "DOCTOR"] },
  { href: "/health/prescriptions", label: "Prescription Summary",   icon: Pill,      ai: true,  roles: ["ELDERLY", "FAMILY", "DOCTOR"] },
  { href: "/health/meals",         label: "Meals & Nutrition",      icon: Utensils,  ai: true,  roles: ["ELDERLY", "FAMILY", "DOCTOR"] },
];

// Module 3 — Mental Health (private; family is intentionally excluded)
const NAV_MENTAL = [
  { href: "/mental/mood",     label: "Mood Tracker",       icon: Brain,          ai: true,  roles: ["ELDERLY", "DOCTOR"] },
  { href: "/mental/chat",     label: "AI Companion",       icon: MessageSquare,  ai: true,  roles: ["ELDERLY"] },
  { href: "/mental/wellness", label: "Wellness Tips",      icon: Sparkles,       ai: true,  roles: ["ELDERLY", "DOCTOR"] },
];

// Module 4 — Doctor Support (DOCTOR-only)
const NAV_DOCTOR = [
  { href: "/doctor/classify",  label: "Disease Diagnosis", icon: Microscope,    ai: true, roles: ["ELDERLY", "FAMILY", "DOCTOR"] },
  { href: "/doctor/summarize", label: "Report Summary",    icon: FileSearch,    ai: true, roles: ["ELDERLY", "FAMILY", "DOCTOR"] },
  { href: "/doctor/vqa",       label: "Medical Q&A",       icon: MessageCircle, ai: true, roles: ["ELDERLY", "FAMILY", "DOCTOR"] },
];

// Module 5 — Family & Emergency
const NAV_FAMILY = [
  { href: "/family/sos",      label: "Emergency / SOS", icon: Siren,         ai: false, roles: ["ELDERLY", "FAMILY", "DOCTOR"] },
  { href: "/family/messages", label: "Family Chat",     icon: MessageCircle, ai: false, roles: ["ELDERLY", "FAMILY", "DOCTOR"] },
  { href: "/family/digests",  label: "Daily Updates",   icon: Newspaper,     ai: false, roles: ["ELDERLY", "FAMILY", "DOCTOR"] },
];


function NavItem({ href, label, icon: Icon, ai, onNavigate }) {
  const pathname = usePathname();
  const active = pathname === href || pathname.startsWith(href + "/");
  return (
    <Link
      href={href}
      onClick={onNavigate}
      className={cn(
        "flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm transition-colors",
        active
          ? "bg-accent/10 text-accent font-semibold"
          : "text-muted hover:text-text hover:bg-surface2"
      )}
    >
      <Icon size={16} className="flex-shrink-0" />
      <span className="flex-1 truncate">{label}</span>
      {ai && (
        <span className={cn(
          "text-[9px] font-bold px-1.5 py-0.5 rounded border",
          active ? "border-accent/30 text-accent bg-accent/10"
                 : "border-warn/30 text-warn bg-warn/10"
        )}>AI</span>
      )}
    </Link>
  );
}


function NavSection({ label, items, role, onNavigate }) {
  const visible = items.filter((i) => !i.roles || i.roles.includes(role));
  if (visible.length === 0) return null;
  return (
    <div className="space-y-0.5 mt-3">
      <p className="text-[10px] font-bold text-muted uppercase tracking-widest px-3 pt-2 pb-1.5">
        {label}
      </p>
      {visible.map((item) => <NavItem key={item.href} {...item} onNavigate={onNavigate} />)}
    </div>
  );
}


export default function Sidebar({ onNavigate }) {
  const router = useRouter();
  const { user, logout } = useAuthStore();
  const role = user?.role || "ELDERLY";

  const handleLogout = () => {
    logout();
    router.replace("/login");
  };

  const roleMeta = {
    ELDERLY: { label: "Patient",       icon: User,        color: "info"    },
    FAMILY:  { label: "Family member", icon: Users,       color: "warn"    },
    DOCTOR:  { label: "Doctor",        icon: Stethoscope, color: "success" },
  }[role];
  const RoleIcon = roleMeta?.icon || User;

  return (
    <aside className="flex flex-col h-full w-64 bg-surface border-r border-border">
      {/* Brand */}
      <div className="px-5 py-5 border-b border-border flex items-center gap-3">
        <div className="w-9 h-9 rounded-xl bg-accent flex items-center justify-center flex-shrink-0">
          <Heart size={16} className="text-white dark:text-slate-900" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="font-bold text-text">CareAI</p>
          <p className="text-[10px] text-muted -mt-0.5 truncate">
            Modules 1 + 2 ready
          </p>
        </div>
        {/* Mobile close */}
        {onNavigate && (
          <button
            onClick={onNavigate}
            className="md:hidden p-1.5 rounded-lg text-muted hover:text-text hover:bg-surface2"
            aria-label="Close menu"
          >
            <X size={16} />
          </button>
        )}
      </div>

      {/* Nav */}
      <nav className="flex-1 overflow-y-auto p-2">
        <NavItem href="/dashboard" label="Dashboard" icon={LayoutDashboard} onNavigate={onNavigate} />
        <NavSection label="Physical Monitoring" items={NAV_PHYSICAL} role={role} onNavigate={onNavigate} />
        <NavSection label="Health Management"   items={NAV_HEALTH}   role={role} onNavigate={onNavigate} />
        <NavSection label="Mental Health"        items={NAV_MENTAL}   role={role} onNavigate={onNavigate} />
        <NavSection label="AI Medical Tools"     items={NAV_DOCTOR}   role={role} onNavigate={onNavigate} />
        <NavSection label="Family & Emergency"   items={NAV_FAMILY}   role={role} onNavigate={onNavigate} />
        <div className="mt-3 pt-2 border-t border-border">
          <NavItem href="/settings" label="Settings & Connections" icon={Settings} onNavigate={onNavigate} />
        </div>
      </nav>

      {/* Brand subtitle update */}

      {/* Profile + logout */}
      <div className="p-3 border-t border-border space-y-2">
        <div className="flex items-center gap-3 px-2 py-2 rounded-xl">
          <div className="w-9 h-9 rounded-xl bg-surface2 flex items-center justify-center text-muted">
            <RoleIcon size={16} />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-text truncate">{user?.name}</p>
            <Badge variant={roleMeta?.color} className="mt-0.5">{roleMeta?.label}</Badge>
          </div>
        </div>
        <button
          onClick={handleLogout}
          className="w-full flex items-center gap-3 px-3 py-2 rounded-xl text-sm
                     text-muted hover:text-danger hover:bg-danger/10 transition-colors"
        >
          <LogOut size={15} />
          <span>Sign out</span>
        </button>
      </div>
    </aside>
  );
}
