import { User } from "lucide-react";
import styles from "./Avatar.module.css";

type AvatarProps = {
  name: string;
  /** Used for the initial when the name is empty (without "@"). */
  handle?: string;
  /** sm = 2rem, md = 2.5rem, post = 2.5rem (2.25rem under 480px),
   *  lg = 5rem (4.5rem under 480px). */
  size?: "sm" | "md" | "post" | "lg";
};

const ICON_SIZES = { sm: 16, md: 20, post: 20, lg: 32 } as const;

/** First letter of the first two words, uppercased. */
function getInitials(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word.charAt(0).toUpperCase())
    .join("");
}

/** Decorative initials circle; the person's name is always given as text elsewhere. */
export default function Avatar({
  name,
  handle,
  size = "sm",
}: AvatarProps) {
  const initials =
    getInitials(name) || (handle?.trim().charAt(0).toUpperCase() ?? "");

  return (
    <span
      className={[styles.avatar, size !== "sm" && styles[size]]
        .filter(Boolean)
        .join(" ")}
      aria-hidden="true"
    >
      {initials || <User size={ICON_SIZES[size]} />}
    </span>
  );
}
