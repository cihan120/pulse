/* ---------- App-wide screen reader announcements ----------
   Backs the persistent role="status" region in the root layout
   (LiveAnnouncer), so messages survive client-side navigations. */

type Announcement = { text: string; count: number };

const EMPTY: Announcement = { text: "", count: 0 };
const listeners = new Set<() => void>();
let current = EMPTY;

export function subscribeAnnouncements(onChange: () => void) {
  listeners.add(onChange);
  return () => {
    listeners.delete(onChange);
  };
}

export const getAnnouncement = () => current;
export const getServerAnnouncement = () => EMPTY;

/** Announce a message politely. Repeating the same text announces it again. */
export function announce(text: string) {
  current = { text, count: current.count + 1 };
  listeners.forEach((listener) => listener());
}
