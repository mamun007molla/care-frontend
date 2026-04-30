"use client";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";

import { notificationsAPI } from "@/lib/api";
import {
  getPermission, isNotificationSupported, requestPermission, showBrowserNotification,
  wasAskedBefore,
} from "@/lib/browserNotifications";


/**
 * NotificationContext — single source of truth for the bell.
 *
 * - Polls /notifications every 30s
 * - Diffs against last known IDs to detect new ones
 * - Pops a browser notification for each truly new item
 * - Exposes refresh() so other pages can force an update after they
 *   trigger an action that creates a notification
 */
const Ctx = createContext(null);


export function NotificationProvider({ children }) {
  const [items, setItems]       = useState([]);
  const [unread, setUnread]     = useState(0);
  const [loading, setLoading]   = useState(false);
  const [permission, setPermission] = useState("default");
  const seenIds = useRef(new Set());
  const initialFetchDone = useRef(false);

  // Initial permission state on mount
  useEffect(() => {
    if (!isNotificationSupported()) {
      setPermission("unsupported");
      return;
    }
    setPermission(getPermission());
  }, []);

  // Fetch list + diff
  const fetchAll = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const [listR, statsR] = await Promise.all([
        notificationsAPI.list().catch(() => ({ data: [] })),
        notificationsAPI.stats().catch(() => ({ data: { unread: 0, total: 0 } })),
      ]);
      const list = listR.data || [];
      setItems(list);
      setUnread(statsR.data.unread || 0);

      // First fetch: just record IDs, don't pop notifications for existing items
      if (!initialFetchDone.current) {
        list.forEach((n) => seenIds.current.add(n.id));
        initialFetchDone.current = true;
        return;
      }

      // Subsequent fetch: detect truly new items and pop browser notifications
      list.forEach((n) => {
        if (!seenIds.current.has(n.id) && !n.is_read) {
          seenIds.current.add(n.id);
          showBrowserNotification(n.title, {
            body: n.body || "",
            tag: n.id,
            onClick: () => {
              if (n.link) window.location.href = n.link;
            },
          });
        }
      });
    } catch (e) {
      // Silently fail — bell still shows last known state
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  // Poll every 30s; also on mount
  useEffect(() => {
    fetchAll();
    const id = setInterval(() => fetchAll(true), 30_000);
    return () => clearInterval(id);
  }, [fetchAll]);

  // Mark a notification as read (optimistic update)
  const markRead = useCallback(async (id) => {
    setItems((prev) => prev.map((n) => n.id === id ? { ...n, is_read: true } : n));
    setUnread((u) => Math.max(0, u - 1));
    try {
      await notificationsAPI.markRead(id);
    } catch {
      fetchAll(true); // revert via refetch
    }
  }, [fetchAll]);

  const markAllRead = useCallback(async () => {
    setItems((prev) => prev.map((n) => ({ ...n, is_read: true })));
    setUnread(0);
    try {
      await notificationsAPI.markAllRead();
    } catch {
      fetchAll(true);
    }
  }, [fetchAll]);

  const remove = useCallback(async (id) => {
    setItems((prev) => prev.filter((n) => n.id !== id));
    seenIds.current.delete(id);
    try {
      await notificationsAPI.delete(id);
      fetchAll(true); // re-sync stats
    } catch {
      fetchAll(true);
    }
  }, [fetchAll]);

  // Public: ask for browser permission
  const askPermission = useCallback(async () => {
    const result = await requestPermission();
    setPermission(result);
    return result;
  }, []);

  return (
    <Ctx.Provider value={{
      items, unread, loading, permission,
      refresh: () => fetchAll(true),
      markRead, markAllRead, remove, askPermission,
      shouldPromptForPermission: permission === "default" && !wasAskedBefore(),
    }}>
      {children}
    </Ctx.Provider>
  );
}


export function useNotifications() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useNotifications must be inside NotificationProvider");
  return ctx;
}
