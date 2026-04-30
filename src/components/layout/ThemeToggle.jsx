"use client";
import { Monitor, Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { useEffect, useState } from "react";

import { cn } from "@/lib/utils";


/** Three-way toggle: light → dark → system → light. */
export default function ThemeToggle({ className }) {
  const { theme, setTheme, resolvedTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  // Avoid hydration mismatch — render a placeholder until mounted.
  useEffect(() => setMounted(true), []);
  if (!mounted) return <div className={cn("w-9 h-9", className)} />;

  const cycle = () => {
    const order = ["light", "dark", "system"];
    const next = order[(order.indexOf(theme) + 1) % order.length];
    setTheme(next);
  };

  const Icon = theme === "system" ? Monitor : (resolvedTheme === "dark" ? Moon : Sun);
  const label = theme === "system" ? "System" : (theme === "dark" ? "Dark" : "Light");

  return (
    <button
      onClick={cycle}
      className={cn(
        "inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg",
        "text-muted hover:text-text hover:bg-surface2 transition-colors",
        "border border-transparent hover:border-border",
        className
      )}
      title={`Theme: ${label} — click to cycle`}
      aria-label="Toggle theme"
    >
      <Icon size={15} />
      <span className="text-xs font-medium hidden sm:inline">{label}</span>
    </button>
  );
}
