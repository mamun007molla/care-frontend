import ThemeToggle from "@/components/layout/ThemeToggle";


export default function AuthLayout({ children }) {
  return (
    <div className="min-h-screen flex flex-col">
      {/* Top bar with theme toggle */}
      <header className="absolute top-4 right-4 z-10">
        <ThemeToggle />
      </header>

      {/* Centered content */}
      <main className="flex-1 flex items-center justify-center p-4">
        <div className="w-full max-w-md animate-fade-in">{children}</div>
      </main>

      {/* Soft decorative gradient blob — light/dark aware */}
      <div className="fixed inset-0 -z-10 overflow-hidden pointer-events-none">
        <div className="absolute -top-40 -right-40 w-96 h-96 rounded-full
                        bg-accent/10 dark:bg-accent/5 blur-3xl" />
        <div className="absolute -bottom-40 -left-40 w-96 h-96 rounded-full
                        bg-info/10 dark:bg-info/5 blur-3xl" />
      </div>
    </div>
  );
}
