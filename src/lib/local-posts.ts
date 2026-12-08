import type { Post } from "@/lib/posts";

/* ---------- Posts created in this browser ----------
   Saved to localStorage until there's a backend. A tiny external store for
   useSyncExternalStore: the server snapshot is always empty. The parsed,
   validated array is cached in memory (stored images make the raw value
   large), so getSnapshot is cheap and referentially stable; the cache is
   invalidated on writes here and on `storage` events from other tabs. */

const STORAGE_KEY = "pulse:posts";
const CHANGE_EVENT = "pulse:posts-change";

const NO_POSTS: Post[] = [];

/** null = not read yet (or invalidated). */
let cachedPosts: Post[] | null = null;
let highlightedId: string | null = null;

function readRaw(): string | null {
  try {
    return window.localStorage.getItem(STORAGE_KEY);
  } catch {
    // Storage disabled (e.g. some private modes): behave as empty.
    return null;
  }
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

const isCount = (value: unknown) =>
  typeof value === "number" && Number.isFinite(value) && value >= 0;

const isSize = (value: unknown) =>
  typeof value === "number" && Number.isFinite(value) && value > 0;

function isPostImage(value: unknown): value is NonNullable<Post["image"]> {
  return (
    isRecord(value) &&
    typeof value.src === "string" &&
    value.src.startsWith("data:image/") &&
    typeof value.alt === "string" &&
    isSize(value.width) &&
    isSize(value.height)
  );
}

/** Stored data is untrusted: anything that could break rendering is dropped. */
function isPost(value: unknown): value is Post {
  if (!isRecord(value)) return false;
  const { id, author, createdAt, body, image, counts } = value;
  return (
    typeof id === "string" &&
    isRecord(author) &&
    typeof author.name === "string" &&
    typeof author.handle === "string" &&
    typeof body === "string" &&
    typeof createdAt === "string" &&
    !Number.isNaN(Date.parse(createdAt)) &&
    (image === undefined || isPostImage(image)) &&
    isRecord(counts) &&
    isCount(counts.likes) &&
    isCount(counts.comments) &&
    isCount(counts.reposts) &&
    typeof value.liked === "boolean" &&
    typeof value.reposted === "boolean" &&
    typeof value.saved === "boolean"
  );
}

function parse(raw: string | null): Post[] {
  if (!raw) return NO_POSTS;
  try {
    const value: unknown = JSON.parse(raw);
    return Array.isArray(value) ? value.filter(isPost) : NO_POSTS;
  } catch {
    return NO_POSTS;
  }
}

function emitChange() {
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

let watchingStorage = false;

/** Another tab wrote (or cleared) storage: drop the cache and notify. One
 *  module-level listener, so the cache can't go stale while no component
 *  is subscribed (e.g. a feed hidden in the router's back/forward cache).
 *  Writes in this same tab must go through addLocalPost: the storage event
 *  doesn't fire for them, so edits from elsewhere (e.g. devtools) show only
 *  after a reload. */
function watchStorage() {
  if (watchingStorage) return;
  watchingStorage = true;
  window.addEventListener("storage", (event) => {
    if (event.key === STORAGE_KEY || event.key === null) {
      cachedPosts = null;
      emitChange();
    }
  });
}

export function subscribeLocalPosts(onChange: () => void) {
  watchStorage();
  window.addEventListener(CHANGE_EVENT, onChange);
  return () => window.removeEventListener(CHANGE_EVENT, onChange);
}

/** Newest first. */
export function getLocalPosts(): Post[] {
  watchStorage();
  cachedPosts ??= parse(readRaw());
  return cachedPosts;
}

export const getServerLocalPosts = () => NO_POSTS;

/**
 * Prepends a post and notifies subscribers. Throws if storage is unavailable
 * or full (a DOMException named "QuotaExceededError"); nothing is saved then.
 */
export function addLocalPost(post: Post) {
  // Re-read first, so posts written by another tab aren't overwritten.
  cachedPosts = null;
  const next = [post, ...getLocalPosts()];
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  cachedPosts = next;
  emitChange();
}

export function isQuotaExceededError(error: unknown): boolean {
  return (
    error instanceof DOMException &&
    (error.name === "QuotaExceededError" ||
      error.name === "NS_ERROR_DOM_QUOTA_REACHED" ||
      error.code === 22)
  );
}

/* ---------- "Just published" highlight ----------
   Set by the composer once the feed is (about to be) in view; the feed
   tints that card once and then clears it. In memory only, so a reload
   never re-highlights. */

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
