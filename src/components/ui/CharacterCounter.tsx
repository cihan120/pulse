import { POST_MAX_LENGTH } from "@/lib/post-length";
import styles from "./CharacterCounter.module.css";

/* ---------- Character counter ----------
   The progress ring of the post composer and the comment form (both share
   the post limit). Decorative: each form gives screen readers the count
   through its own hint text and threshold announcements (limitLevel). */

/** The ring shows from here; the remaining number from NEAR_LIMIT. */
const RING_FROM = 400;
const NEAR_LIMIT = 480;

const RING_RADIUS = 8;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

type CounterLevel = "hidden" | "ring" | "near" | "over";

function counterLevel(count: number): CounterLevel {
  if (count > POST_MAX_LENGTH) return "over";
  if (count >= NEAR_LIMIT) return "near";
  if (count >= RING_FROM) return "ring";
  return "hidden";
}

/** Thresholds that get a screen reader announcement when crossed. */
export type LimitLevel = "none" | "near" | "limit" | "over";

export function limitLevel(count: number): LimitLevel {
  if (count > POST_MAX_LENGTH) return "over";
  if (count === POST_MAX_LENGTH) return "limit";
  if (count >= NEAR_LIMIT) return "near";
  return "none";
}

/** "12 characters left", "3 characters over the limit". */
export function charactersLeft(count: number) {
  const left = POST_MAX_LENGTH - count;
  if (left < 0) {
    return `${-left} character${left === -1 ? "" : "s"} over the limit`;
  }
  return `${left} character${left === 1 ? "" : "s"} left`;
}

type CharacterCounterProps = {
  /** Current length (see postLength). */
  count: number;
  className?: string;
};

export default function CharacterCounter({
  count,
  className,
}: CharacterCounterProps) {
  const level = counterLevel(count);
  const progress = Math.min(count / POST_MAX_LENGTH, 1);

  return (
    <span
      className={[styles.counter, className].filter(Boolean).join(" ")}
      data-level={level}
      aria-hidden="true"
    >
      <svg className={styles.ring} width="20" height="20" viewBox="0 0 20 20">
        <circle
          className={styles.ringTrack}
          cx="10"
          cy="10"
          r={RING_RADIUS}
          fill="none"
          strokeWidth="2.5"
        />
        <circle
          className={styles.ringArc}
          cx="10"
          cy="10"
          r={RING_RADIUS}
          fill="none"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeDasharray={RING_CIRCUMFERENCE}
          strokeDashoffset={RING_CIRCUMFERENCE * (1 - progress)}
        />
      </svg>
      {(level === "near" || level === "over") && (
        <span className={styles.remaining}>{POST_MAX_LENGTH - count}</span>
      )}
    </span>
  );
}
