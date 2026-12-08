"use client";

import { useLayoutEffect, useSyncExternalStore } from "react";
import { Moon, Sun } from "lucide-react";
import styles from "./ThemeToggle.module.css";

type Theme = "light" | "dark";

// Keep in sync with the inline theme script in src/app/layout.tsx.
const THEME_STORAGE_KEY = "pulse-theme";

function readStoredTheme(): Theme | null {
  try {
    const value = localStorage.getItem(THEME_STORAGE_KEY);
    return value === "light" || value === "dark" ? value : null;
  } catch {
    return null;
  }
}

function resolveTheme(): Theme {
  return (
    readStoredTheme() ??
    (window.matchMedia("(prefers-color-scheme: dark)").matches
      ? "dark"
      : "light")
  );
}

function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-theme"],
  });
  return () => observer.disconnect();
}

const getSnapshot = () => document.documentElement.dataset.theme;
// Unknown on the server: aria-pressed and title are omitted until hydration.
const getServerSnapshot = () => undefined;

export default function ThemeToggle() {
  const theme = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const isDark = theme === undefined ? undefined : theme === "dark";

  // In development, Strict Mode's remount resets <html> attributes and drops
  // the one set by the inline script. Re-apply before paint (no-op in prod).
  useLayoutEffect(() => {
    const root = document.documentElement;
    if (root.dataset.theme !== "light" && root.dataset.theme !== "dark") {
      root.dataset.theme = resolveTheme();
    }
  }, []);

  function toggle() {
    const root = document.documentElement;
    const next: Theme = root.dataset.theme === "dark" ? "light" : "dark";

    // Flip every token in one frame without color transitions.
    root.setAttribute("data-theme-switching", "");
    root.dataset.theme = next;
    try {
      localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // Storage unavailable (private mode, blocked): theme applies for this page only.
    }
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        root.removeAttribute("data-theme-switching");
      });
    });
  }

  return (
    <button
      type="button"
      className={styles.toggle}
      onClick={toggle}
      aria-label="Dark theme"
      aria-pressed={isDark}
      title={
        isDark === undefined
          ? undefined
          : isDark
            ? "Switch to light theme"
            : "Switch to dark theme"
      }
    >
      {/* Shows the target mode; which icon is visible is driven by CSS. */}
      <Moon className={`${styles.icon} ${styles.moon}`} size={18} aria-hidden="true" />
      <Sun className={`${styles.icon} ${styles.sun}`} size={18} aria-hidden="true" />
    </button>
  );
}
