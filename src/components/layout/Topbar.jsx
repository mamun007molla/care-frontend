"use client";
import { CircleAlert, CircleCheck, CircleX, Cpu, Menu } from "lucide-react";
import { useEffect, useState } from "react";

import NotificationBell from "@/components/layout/NotificationBell";
import ThemeToggle from "@/components/layout/ThemeToggle";
import { aiAPI } from "@/lib/api";
import { cn } from "@/lib/utils";


function AIStatusPill() {
  const [status, setStatus] = useState(null);

  useEffect(() => {
    let alive = true;
    aiAPI.status().then((r) => alive && setStatus(r.data)).catch(() => {});
    return () => { alive = false; };
  }, []);

  if (!status) return null;

  const ollamaUp = status.ollama?.available;
  const groqUp   = status.groq?.configured;

  let mode, color, Icon, text;
  if (ollamaUp) {
    mode = "ollama"; color = "text-accent"; Icon = CircleCheck; text = "Ollama";
  } else if (groqUp) {
    mode = "groq";   color = "text-info";   Icon = CircleAlert; text = "Groq fallback";
  } else {
    mode = "none";   color = "text-danger"; Icon = CircleX;     text = "AI offline";
  }

  const tooltip = ollamaUp
    ? `Ollama (${status.ollama.vision_model}) is the active provider.`
    : groqUp
      ? `Ollama unavailable: ${status.ollama?.reason || "?"}\nUsing Groq fallback (${status.groq.vision_model}).`
      : `Ollama: ${status.ollama?.reason || "?"}\nGroq: not configured.\nAdd GROQ_API_KEY or run: ollama serve`;

  return (
    <div
      className={cn(
        "inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border",
        "border-border bg-surface text-xs font-medium",
        color
      )}
      title={tooltip}
    >
      <Cpu size={13} />
      <Icon size={12} />
      <span className="hidden sm:inline">{text}</span>
    </div>
  );
}


export default function Topbar({ onMenuClick }) {
  return (
    <header className="h-14 bg-surface border-b border-border px-4 md:px-6
                       flex items-center justify-between gap-3 flex-shrink-0">
      <div className="flex items-center gap-2">
        <button
          onClick={onMenuClick}
          className="md:hidden p-2 rounded-lg text-muted hover:text-text hover:bg-surface2"
          aria-label="Open menu"
        >
          <Menu size={18} />
        </button>
      </div>

      <div className="flex items-center gap-2">
        <AIStatusPill />
        <NotificationBell />
        <ThemeToggle />
      </div>
    </header>
  );
}
