"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import Sidebar from "@/components/layout/Sidebar";
import Topbar from "@/components/layout/Topbar";
import { Spinner } from "@/components/ui";
import { NotificationProvider } from "@/features/notifications/NotificationContext";
import useAuthStore from "@/lib/auth";


export default function AppLayout({ children }) {
  const router = useRouter();
  const { user, hydrated, hydrate } = useAuthStore();
  const [drawerOpen, setDrawerOpen] = useState(false);

  // Hydrate from localStorage on mount
  useEffect(() => { hydrate(); }, [hydrate]);

  // Redirect to /login once hydrated and no user
  useEffect(() => {
    if (hydrated && !user) router.replace("/login");
  }, [hydrated, user, router]);

  // Loading state until hydrated
  if (!hydrated || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Spinner size={32} />
      </div>
    );
  }

  return (
    <NotificationProvider>
      <div className="h-screen flex bg-bg overflow-hidden">
        {/* Desktop sidebar */}
        <div className="hidden md:flex flex-shrink-0">
          <Sidebar />
        </div>

        {/* Mobile drawer */}
        {drawerOpen && (
          <div className="md:hidden fixed inset-0 z-40 flex">
            <div
              className="absolute inset-0 bg-slate-900/50 dark:bg-slate-950/70 backdrop-blur-sm"
              onClick={() => setDrawerOpen(false)}
            />
            <div className="relative animate-slide-up">
              <Sidebar onNavigate={() => setDrawerOpen(false)} />
            </div>
          </div>
        )}

        {/* Main */}
        <div className="flex-1 flex flex-col overflow-hidden">
          <Topbar onMenuClick={() => setDrawerOpen(true)} />
          <main className="flex-1 overflow-y-auto p-4 md:p-6 lg:p-8 animate-fade-in">
            <div className="max-w-7xl mx-auto">{children}</div>
          </main>
        </div>
      </div>
    </NotificationProvider>
  );
}
