/* ---------- "Just published" highlight ----------
   Set by the composer once the feed is (about to be) in view; the feed
   tints that card once and then clears it. A tiny external store for
   useSyncExternalStore, in memory only, so a reload never re-highlights. */

const listeners = new Set<() => void>();
let highlightedId: string | null = null;

function emitChange() {
  listeners.forEach((listener) => listener());
}

export function subscribeHighlightedPost(onChange: () => void) {
  listeners.add(onChange);
  return () => {
    listeners.delete(onChange);
  };
}

export function highlightPost(id: string) {
  highlightedId = id;
  emitChange();
}

export function clearHighlightedPost() {
  if (highlightedId === null) return;
  highlightedId = null;
  emitChange();
}

export const getHighlightedPostId = () => highlightedId;
export const getServerHighlightedPostId = () => null;
