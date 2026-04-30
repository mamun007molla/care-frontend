"use client";
import { formatDistanceToNow } from "date-fns";
import {
  AlertTriangle, Bell, BellOff, Check, CheckCheck, FileText, Heart,
  Pill, Stethoscope, Trash2, User, Utensils, X,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { Badge } from "@/components/ui";
import { useNotifications } from "@/features/notifications/NotificationContext";
import { cn } from "@/lib/utils";


// Map notification type → icon + color
const TYPE_META = {
  MEDICATION_REMINDER: { icon: Pill,            color: "text-warn"   },
  MEAL_REMINDER:       { icon: Utensils,        color: "text-warn"   },
  EXERCISE_REMINDER:   { icon: Heart,           color: "text-warn"   },
  GENERIC_REMINDER:    { icon: Bell,            color: "text-info"   },
  VISIT_ADDED:         { icon: Stethoscope,     color: "text-info"   },
  PRESCRIPTION_ADDED:  { icon: FileText,        color: "text-accent" },
  FALL_DETECTED:       { icon: AlertTriangle,   color: "text-danger" },
  CONNECTION_ADDED:    { icon: User,            color: "text-info"   },
  INFO:                { icon: Bell,            color: "text-muted"  },
};


export default function NotificationBell() {
  const router = useRouter();
  const {
    items, unread, permission, askPermission, shouldPromptForPermission,
    markRead, markAllRead, remove,
  } = useNotifications();

  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  // Click-outside to close
  useEffect(() => {
    if (!open) return;
    const handler = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [open]);

  // Auto-prompt for browser permission once when bell first opens
  useEffect(() => {
    if (open && shouldPromptForPermission) {
      // Slight delay so user sees the bell open before the prompt
      const t = setTimeout(() => askPermission(), 500);
      return () => clearTimeout(t);
    }
  }, [open, shouldPromptForPermission, askPermission]);

  const handleClick = async (n) => {
    if (!n.is_read) await markRead(n.id);
    if (n.link) {
      router.push(n.link);
      setOpen(false);
    }
  };

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((v) => !v)}
        className={cn(
          "relative inline-flex items-center justify-center p-2 rounded-lg",
          "text-muted hover:text-text hover:bg-surface2 transition-colors",
          "border border-transparent hover:border-border"
        )}
        aria-label="Notifications"
        title="Notifications"
      >
        <Bell size={16} />
        {unread > 0 && (
          <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1
                           rounded-full bg-danger text-white text-[10px]
                           font-bold flex items-center justify-center">
            {unread > 99 ? "99+" : unread}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-surface border border-border
                        rounded-xl shadow-elev dark:shadow-elev-dark z-50 animate-fade-in
                        max-h-[80vh] flex flex-col overflow-hidden">
          {/* Header */}
          <div className="px-4 py-3 border-b border-border flex items-center justify-between">
            <div>
              <h3 className="font-semibold text-text text-sm">Notifications</h3>
              {unread > 0 && (
                <p className="text-xs text-muted">{unread} unread</p>
              )}
            </div>
            <div className="flex items-center gap-1">
              {unread > 0 && (
                <button
                  onClick={markAllRead}
                  className="text-xs text-accent hover:underline px-2 py-1"
                  title="Mark all as read"
                >
                  <CheckCheck size={14} className="inline" /> All read
                </button>
              )}
            </div>
          </div>

          {/* Permission banner */}
          {permission === "default" && (
            <button
              onClick={askPermission}
              className="px-4 py-2 bg-info/10 text-info text-xs text-left
                         border-b border-border hover:bg-info/15 transition-colors"
            >
              <Bell size={11} className="inline mr-1" />
              <span className="font-semibold">Enable browser notifications</span>
              <span className="text-info/70 block mt-0.5">
                Get reminders even when CareAI is in another tab
              </span>
            </button>
          )}
          {permission === "denied" && (
            <div className="px-4 py-2 bg-warn/10 text-warn text-xs border-b border-border">
              <BellOff size={11} className="inline mr-1" />
              Browser notifications blocked. Enable from your browser site settings.
            </div>
          )}

          {/* List */}
          <div className="flex-1 overflow-y-auto">
            {items.length === 0 ? (
              <div className="py-10 text-center">
                <Bell size={20} className="mx-auto text-muted mb-2" />
                <p className="text-sm text-muted">No notifications yet</p>
              </div>
            ) : (
              <ul className="divide-y divide-border">
                {items.map((n) => {
                  const meta = TYPE_META[n.type] || TYPE_META.INFO;
                  const Icon = meta.icon;
                  return (
                    <li key={n.id}
                        className={cn(
                          "group flex items-start gap-3 px-4 py-3 hover:bg-surface2",
                          "transition-colors cursor-pointer relative",
                          !n.is_read && "bg-accent/5"
                        )}
                        onClick={() => handleClick(n)}
                    >
                      <div className={cn(
                        "w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0",
                        "bg-surface2", meta.color
                      )}>
                        <Icon size={14} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className={cn(
                          "text-sm leading-tight",
                          !n.is_read ? "font-semibold text-text" : "text-muted"
                        )}>
                          {n.title}
                        </p>
                        {n.body && (
                          <p className="text-xs text-muted mt-0.5 line-clamp-2">
                            {n.body}
                          </p>
                        )}
                        <p className="text-[10px] text-muted/70 mt-1">
                          {formatDistanceToNow(new Date(n.created_at), { addSuffix: true })}
                          {n.source_user_name && (
                            <> · by {n.source_user_name}</>
                          )}
                        </p>
                      </div>

                      {/* Hover actions */}
                      <div className="flex flex-col gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                        {!n.is_read && (
                          <button
                            onClick={(e) => { e.stopPropagation(); markRead(n.id); }}
                            className="p-1 rounded hover:bg-accent/10 text-muted hover:text-accent"
                            title="Mark as read"
                          >
                            <Check size={11} />
                          </button>
                        )}
                        <button
                          onClick={(e) => { e.stopPropagation(); remove(n.id); }}
                          className="p-1 rounded hover:bg-danger/10 text-muted hover:text-danger"
                          title="Delete"
                        >
                          <Trash2 size={11} />
                        </button>
                      </div>

                      {/* Unread dot */}
                      {!n.is_read && (
                        <span className="absolute right-2 top-1/2 -translate-y-1/2 w-1.5 h-1.5 bg-accent rounded-full" />
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
