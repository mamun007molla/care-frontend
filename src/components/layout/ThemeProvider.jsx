"use client";
import { ThemeProvider as NextThemes } from "next-themes";
import { useEffect } from "react";


export default function ThemeProvider({ children }) {
  // Add a `transition` class to <html> shortly after mount so theme swaps
  // animate but the initial paint doesn't. Avoids flash-of-wrong-theme.
  useEffect(() => {
    const t = setTimeout(() => document.documentElement.classList.add("transition"), 100);
    return () => clearTimeout(t);
  }, []);

  return (
    <NextThemes
      attribute="class"
      defaultTheme="system"
      enableSystem
      disableTransitionOnChange={false}
      themes={["light", "dark"]}
    >
      {children}
    </NextThemes>
  );
}
