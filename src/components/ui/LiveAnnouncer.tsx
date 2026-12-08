"use client";

import { useSyncExternalStore } from "react";
import {
  getAnnouncement,
  getServerAnnouncement,
  subscribeAnnouncements,
} from "@/lib/announce";

/**
 * Persistent, visually hidden status region for app-wide announcements
 * (e.g. "Post published."). Rendered once by the root layout so it outlives
 * route changes. A trailing no-break space alternates between announcements,
 * so the same message twice in a row is still read out.
 */
export default function LiveAnnouncer() {
  const { text, count } = useSyncExternalStore(
    subscribeAnnouncements,
    getAnnouncement,
    getServerAnnouncement,
  );
  return (
    <p role="status" className="visuallyHidden">
      {text}
      {text && count % 2 === 1 ? " " : ""}
    </p>
  );
}
