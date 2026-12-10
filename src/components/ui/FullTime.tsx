"use client";

import { useHydrated } from "@/lib/use-hydrated";

const timeFormat = new Intl.DateTimeFormat("en", {
  hour: "numeric",
  minute: "2-digit",
});
const dateFormat = new Intl.DateTimeFormat("en", {
  month: "short",
  day: "numeric",
  year: "numeric",
});

type FullTimeProps = {
  /** ISO 8601 timestamp. */
  dateTime: string;
  id?: string;
  className?: string;
};

/**
 * "3:42 PM · Mar 4, 2026", in the browser's time zone. The server render
 * and hydration use the server's time zone (a mismatch is expected and
 * suppressed); the element then remounts with the browser-local text, as
 * RelativeTime does.
 */
export default function FullTime({ dateTime, id, className }: FullTimeProps) {
  const hydrated = useHydrated();
  const date = new Date(dateTime);

  return (
    <time
      key={hydrated ? "client" : "server"}
      id={id}
      className={className}
      dateTime={dateTime}
      suppressHydrationWarning
    >
      {timeFormat.format(date)}
      <span aria-hidden="true"> · </span>
      <span className="visuallyHidden">, </span>
      {dateFormat.format(date)}
    </time>
  );
}
