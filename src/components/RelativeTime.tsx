"use client";

import { useSyncExternalStore } from "react";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/* ---------- Shared minute clock ----------
   One interval for every RelativeTime on the page. The server snapshot is
   null, so the hydration render always matches the server HTML structure;
   React then re-renders once with the real client clock. */

const listeners = new Set<() => void>();
let clock: number | null = null;
let timer: ReturnType<typeof setInterval> | undefined;

function readClock() {
  clock ??= Date.now();
  return clock;
}

function subscribe(onChange: () => void) {
  listeners.add(onChange);
  if (listeners.size === 1) {
    // Always refresh: a render that never mounted may have left an old value.
    clock = Date.now();
    timer = setInterval(() => {
      clock = Date.now();
      listeners.forEach((listener) => listener());
    }, MINUTE);
  }
  return () => {
    listeners.delete(onChange);
    if (listeners.size === 0) {
      clearInterval(timer);
      clock = null;
    }
  };
}

const getServerSnapshot = () => null;

// Fresh read for the server render and the hydration render.
const currentTime = () => Date.now();

/* ---------- Formatting ---------- */

const shortDate = new Intl.DateTimeFormat("en", {
  month: "short",
  day: "numeric",
});
const shortDateWithYear = new Intl.DateTimeFormat("en", {
  month: "short",
  day: "numeric",
  year: "numeric",
});
const fullDateTime = new Intl.DateTimeFormat("en", {
  dateStyle: "medium",
  timeStyle: "short",
});

/** "now", "5m", "3h", "2d", "Mar 4" (same year) or "Mar 4, 2025". */
export function formatRelative(date: Date, now: number) {
  const age = now - date.getTime();
  if (age < MINUTE) return "now";
  if (age < HOUR) return `${Math.floor(age / MINUTE)}m`;
  if (age < DAY) return `${Math.floor(age / HOUR)}h`;
  if (age < 7 * DAY) return `${Math.floor(age / DAY)}d`;
  return date.getFullYear() === new Date(now).getFullYear()
    ? shortDate.format(date)
    : shortDateWithYear.format(date);
}

type RelativeTimeProps = {
  /** ISO 8601 timestamp. */
  dateTime: string;
  id?: string;
  className?: string;
};

export default function RelativeTime({
  dateTime,
  id,
  className,
}: RelativeTimeProps) {
  const now = useSyncExternalStore(subscribe, readClock, getServerSnapshot);
  const date = new Date(dateTime);
  // Server render and hydration (now === null) use the render-time clock and
  // the runtime's time zone; any mismatch with the browser is expected and
  // suppressed. Once the client clock is available the key changes, so the
  // element remounts with browser-local text and title.
  const reference = now ?? currentTime();

  return (
    <time
      key={now === null ? "server" : "client"}
      id={id}
      className={className}
      dateTime={dateTime}
      title={fullDateTime.format(date)}
      suppressHydrationWarning
    >
      {formatRelative(date, reference)}
    </time>
  );
}
