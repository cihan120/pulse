import Link from "next/link";
import { Plus } from "lucide-react";
import styles from "./CreateButton.module.css";

type CreateButtonProps = {
  label?: string;
  /** Collapse to an icon-only circle under 600px (label stays for screen readers). */
  compact?: boolean;
  className?: string;
};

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
    >
      <Plus size={18} aria-hidden="true" />
      <span className={compact ? "visuallyHiddenBelowSm" : undefined}>
        {label}
      </span>
    </Link>
  );
}
