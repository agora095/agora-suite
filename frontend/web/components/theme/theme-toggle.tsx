"use client";

import React from "react";
import { Moon, Sun } from "lucide-react";

type Mode = "light" | "dark";

function apply(mode: Mode) {
  const root = document.documentElement;
  root.classList.toggle("dark", mode === "dark");
  root.style.colorScheme = mode;
  try {
    localStorage.setItem("agora-theme", mode);
  } catch {
    /* ignore */
  }
}

export function ThemeToggle() {
  const [mode, setMode] = React.useState<Mode>("light");

  React.useEffect(() => {
    let stored: string | null = null;
    try {
      stored = localStorage.getItem("agora-theme");
    } catch {
      /* ignore */
    }
    const prefersDark =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-color-scheme: dark)").matches;
    const initial: Mode =
      stored === "dark" || stored === "light" ? (stored as Mode) : prefersDark ? "dark" : "light";
    setMode(initial);
    apply(initial);
  }, []);

  const toggle = () => {
    const next: Mode = mode === "dark" ? "light" : "dark";
    setMode(next);
    apply(next);
  };

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={`Switch to ${mode === "dark" ? "light" : "dark"} mode`}
      title={`Switch to ${mode === "dark" ? "light" : "dark"} mode`}
      className="flex size-9 items-center justify-center rounded-full text-ink-soft transition-colors hover:bg-sunken hover:text-ink focus-visible:outline"
    >
      {mode === "dark" ? <Sun className="size-4.5" /> : <Moon className="size-4.5" />}
    </button>
  );
}
