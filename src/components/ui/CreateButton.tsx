"use client";

import type { MouseEvent } from "react";
import Link from "next/link";
import { Plus } from "lucide-react";
import { requestComposerFocus } from "@/lib/focus-composer";
import styles from "./CreateButton.module.css";

type CreateButtonProps = {
  label?: string;
  /** Collapse to an icon-only circle under 600px (label stays for screen readers). */
  compact?: boolean;
  className?: string;
};

/** Already on the full-page composer: focus it instead of navigating, which
 *  the intercepting modal route would turn into a second composer. */
function onClick(event: MouseEvent<HTMLAnchorElement>) {
  if (window.location.pathname !== "/create") return;
  // Modified clicks (new tab/window) keep the browser's default.
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  requestComposerFocus();
}

/** The gradient primary action that links to the post composer. */
export default function CreateButton({
  label = "Create",
  compact = false,
  className,
}: CreateButtonProps) {
  return (
    <Link
      className={[styles.button, compact && styles.compact, className]
        .filter(Boolean)
        .join(" ")}
      href="/create"
      onClick={onClick}
    >
      <Plus size={18} aria-hidden="true" />
      <span className={compact ? "visuallyHiddenBelowSm" : undefined}>
        {label}
      </span>
    </Link>
  );
}
