"use client";
import { Loader2, X } from "lucide-react";
import { forwardRef } from "react";

import { cn } from "@/lib/utils";


// ════════════════════════════════════════════════════════════════════════════
// Button
// ════════════════════════════════════════════════════════════════════════════
export const Button = forwardRef(function Button(
  { children, variant = "primary", size = "md", loading, className, disabled, ...props },
  ref
) {
  const base = "inline-flex items-center justify-center gap-2 font-medium rounded-xl " +
               "transition-all disabled:opacity-50 disabled:cursor-not-allowed " +
               "active:scale-[0.98] focus-visible:outline focus-visible:outline-2 " +
               "focus-visible:outline-offset-2 focus-visible:outline-accent";
  const variants = {
    primary:   "bg-accent text-white hover:opacity-90 shadow-soft dark:text-slate-900",
    secondary: "bg-surface text-text border border-border hover:bg-surface2",
    outline:   "bg-transparent text-text border border-border hover:bg-surface2",
    ghost:     "bg-transparent text-muted hover:text-text hover:bg-surface2",
    danger:    "bg-danger/10 text-danger border border-danger/30 hover:bg-danger/20",
    sos:       "bg-danger text-white hover:opacity-90 shadow-soft animate-pulse-soft",
  };
  const sizes = {
    sm:   "px-3 py-1.5 text-xs",
    md:   "px-4 py-2 text-sm",
    lg:   "px-6 py-3 text-base",
    icon: "p-2",
  };
  return (
    <button
      ref={ref}
      disabled={disabled || loading}
      className={cn(base, variants[variant], sizes[size], className)}
      {...props}
    >
      {loading && <Loader2 size={14} className="animate-spin" />}
      {children}
    </button>
  );
});


// ════════════════════════════════════════════════════════════════════════════
// Card
// ════════════════════════════════════════════════════════════════════════════
export function Card({ children, className, ...props }) {
  return (
    <div
      className={cn(
        "bg-surface border border-border rounded-2xl shadow-soft",
        "dark:shadow-elev-dark",
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}

export function CardHeader({ children, className }) {
  return (
    <div className={cn("px-6 pt-5 pb-4 border-b border-border", className)}>
      {children}
    </div>
  );
}

export function CardBody({ children, className }) {
  return <div className={cn("px-6 py-5", className)}>{children}</div>;
}


// ════════════════════════════════════════════════════════════════════════════
// Input + Label
// ════════════════════════════════════════════════════════════════════════════
export const Input = forwardRef(function Input({ className, type = "text", ...props }, ref) {
  return (
    <input
      ref={ref}
      type={type}
      className={cn(
        "w-full px-3.5 py-2.5 rounded-xl text-sm",
        "bg-surface border border-border text-text placeholder:text-muted",
        "focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20",
        "transition-colors",
        className
      )}
      {...props}
    />
  );
});

export const Textarea = forwardRef(function Textarea({ className, rows = 3, ...props }, ref) {
  return (
    <textarea
      ref={ref}
      rows={rows}
      className={cn(
        "w-full px-3.5 py-2.5 rounded-xl text-sm",
        "bg-surface border border-border text-text placeholder:text-muted",
        "focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20",
        "transition-colors resize-y",
        className
      )}
      {...props}
    />
  );
});

export const Select = forwardRef(function Select({ className, children, ...props }, ref) {
  return (
    <select
      ref={ref}
      className={cn(
        "w-full px-3.5 py-2.5 rounded-xl text-sm",
        "bg-surface border border-border text-text",
        "focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20",
        "transition-colors cursor-pointer",
        className
      )}
      {...props}
    >
      {children}
    </select>
  );
});

export function Label({ children, htmlFor, required, className }) {
  return (
    <label
      htmlFor={htmlFor}
      className={cn("block text-xs font-medium text-muted uppercase tracking-wider mb-1.5", className)}
    >
      {children}
      {required && <span className="text-danger ml-0.5">*</span>}
    </label>
  );
}

export function Field({ label, htmlFor, required, error, children, hint }) {
  return (
    <div className="space-y-1.5">
      {label && <Label htmlFor={htmlFor} required={required}>{label}</Label>}
      {children}
      {hint && !error && <p className="text-xs text-muted">{hint}</p>}
      {error && <p className="text-xs text-danger">{error}</p>}
    </div>
  );
}


// ════════════════════════════════════════════════════════════════════════════
// Badge
// ════════════════════════════════════════════════════════════════════════════
export function Badge({ children, variant = "default", className }) {
  const v = {
    default: "bg-surface2 text-muted border-border",
    success: "bg-accent/10 text-accent border-accent/30",
    warn:    "bg-warn/10 text-warn border-warn/30",
    danger:  "bg-danger/10 text-danger border-danger/30",
    info:    "bg-info/10 text-info border-info/30",
    accent:  "bg-accent text-white dark:text-slate-900 border-transparent",
  };
  return (
    <span
      className={cn(
        "inline-flex items-center px-2.5 py-0.5 text-xs font-medium rounded-full border",
        v[variant],
        className
      )}
    >
      {children}
    </span>
  );
}


// ════════════════════════════════════════════════════════════════════════════
// Spinner
// ════════════════════════════════════════════════════════════════════════════
export function Spinner({ size = 20, className }) {
  return <Loader2 size={size} className={cn("animate-spin text-muted", className)} />;
}


// ════════════════════════════════════════════════════════════════════════════
// Modal
// ════════════════════════════════════════════════════════════════════════════
export function Modal({ open, onClose, title, children, maxWidth = "max-w-lg", footer }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 animate-fade-in">
      <div
        className="absolute inset-0 bg-slate-900/40 dark:bg-slate-950/70 backdrop-blur-sm"
        onClick={onClose}
      />
      <div
        className={cn(
          "relative w-full bg-surface border border-border rounded-2xl shadow-elev",
          "dark:shadow-elev-dark animate-slide-up",
          maxWidth
        )}
      >
        {title && (
          <div className="flex items-center justify-between px-6 py-4 border-b border-border">
            <h2 className="font-semibold text-base text-text">{title}</h2>
            <button
              onClick={onClose}
              className="text-muted hover:text-text p-1 rounded-lg hover:bg-surface2 transition-colors"
              aria-label="Close"
            >
              <X size={18} />
            </button>
          </div>
        )}
        <div className="px-6 py-5 max-h-[70vh] overflow-y-auto">{children}</div>
        {footer && (
          <div className="px-6 py-4 border-t border-border flex items-center justify-end gap-2">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}


// ════════════════════════════════════════════════════════════════════════════
// EmptyState
// ════════════════════════════════════════════════════════════════════════════
export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="flex flex-col items-center justify-center py-14 px-4 text-center">
      {Icon && (
        <div className="w-12 h-12 rounded-2xl bg-surface2 flex items-center justify-center mb-4 text-muted">
          {/* Icon may be a regular function OR a React forwardRef object — both are valid components */}
          <Icon size={22} />
        </div>
      )}
      <h3 className="text-sm font-semibold text-text mb-1">{title}</h3>
      {description && <p className="text-xs text-muted max-w-sm mb-4">{description}</p>}
      {action}
    </div>
  );
}


// ════════════════════════════════════════════════════════════════════════════
// StatCard
// ════════════════════════════════════════════════════════════════════════════
export function StatCard({ label, value, icon: Icon, color = "text-accent", sub }) {
  return (
    <Card className="p-5">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs font-medium text-muted uppercase tracking-wider mb-1">{label}</p>
          <p className={cn("text-2xl font-bold", color)}>{value}</p>
          {sub && <p className="text-xs text-muted mt-1">{sub}</p>}
        </div>
        {Icon && (
          <div className="w-9 h-9 rounded-xl bg-surface2 flex items-center justify-center text-muted">
            <Icon size={18} />
          </div>
        )}
      </div>
    </Card>
  );
}


// ════════════════════════════════════════════════════════════════════════════
// PageHeader
// ════════════════════════════════════════════════════════════════════════════
export function PageHeader({ title, description, action }) {
  return (
    <div className="flex items-start justify-between mb-6 gap-4">
      <div>
        <h1 className="text-2xl font-bold text-text">{title}</h1>
        {description && <p className="text-sm text-muted mt-1">{description}</p>}
      </div>
      {action && <div className="flex-shrink-0">{action}</div>}
    </div>
  );
}


// ════════════════════════════════════════════════════════════════════════════
// AuditLine — small "by Dr. X (DOCTOR) · 5m ago" pill
// ════════════════════════════════════════════════════════════════════════════
export function AuditLine({ audit, when, className }) {
  if (!audit?.name && !when) return null;
  const role = audit?.role;
  const roleColors = {
    DOCTOR:  "text-info",
    FAMILY:  "text-warn",
    ELDERLY: "text-muted",
  };
  return (
    <div className={cn("flex items-center gap-1.5 text-[11px] text-muted", className)}>
      {audit?.name && (
        <>
          <span>by</span>
          <span className={cn("font-medium", roleColors[role] || "text-muted")}>
            {audit.name}
          </span>
          {role && <span className="text-muted/60">· {role.toLowerCase()}</span>}
        </>
      )}
      {when && (
        <>
          {audit?.name && <span className="text-muted/40">·</span>}
          <span>{when}</span>
        </>
      )}
    </div>
  );
}


// TabSwitch — segmented control for switching between two or more tabs
export function TabSwitch({ value, onChange, items, className = "" }) {
  return (
    <div className={`inline-flex bg-surface2 rounded-xl p-1 ${className}`}>
      {items.map((item) => {
        const active = value === item.value;
        const Icon  = item.icon;
        return (
          <button key={item.value}
            onClick={() => onChange(item.value)}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors
                        flex items-center gap-1.5
                        ${active
                          ? "bg-surface text-text shadow-sm"
                          : "text-muted hover:text-text"}`}>
            {Icon && <Icon size={14} />}
            {item.label}
          </button>
        );
      })}
    </div>
  );
}
