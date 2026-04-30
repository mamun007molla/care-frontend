import "@/styles/globals.css";
import { Toaster } from "react-hot-toast";

import ThemeProvider from "@/components/layout/ThemeProvider";


export const metadata = {
  title: "CareAI — Elderly Monitoring System",
  description: "AI-powered elderly health monitoring, tracking & companion system",
};

export default function RootLayout({ children }) {
  return (
    // suppressHydrationWarning is required because next-themes rewrites <html class>
    // before React hydrates — the warning is benign in this case.
    <html lang="en" suppressHydrationWarning>
      <body>
        <ThemeProvider>
          {children}

          <Toaster
            position="top-right"
            toastOptions={{
              className: "!bg-surface !text-text !border !border-border",
              style: { borderRadius: "12px", fontSize: "13px" },
              success: { iconTheme: { primary: "rgb(var(--accent))", secondary: "rgb(var(--surface))" } },
              error:   { iconTheme: { primary: "rgb(var(--danger))", secondary: "rgb(var(--surface))" } },
            }}
          />
        </ThemeProvider>
      </body>
    </html>
  );
}
