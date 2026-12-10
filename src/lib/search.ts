import { parseHashtag } from "@/lib/post-tokens";
import type { PostsPage } from "@/lib/posts";
import type { UserListItem } from "@/lib/users";

/* ---------- Search and trending ----------
   What the search box and the trending card work with. Shared by the
   server (src/server/search.ts) and client components. */

export const SEARCH_QUERY_MAX_LENGTH = 100;

/**
 * What a search is for, from its first character:
 * - "#design": the tag's posts (same list as /tag/design)
 * - "@ada": people first (handle prefix), then posts mentioning the word
 * - anything else: posts containing the words, and a few matching people
 */
export type SearchQuery =
  | { kind: "tag"; tag: string }
  | { kind: "user"; handle: string }
  | { kind: "text"; text: string };

const HANDLE_QUERY = /^[a-z0-9_]{1,64}$/;

/**
 * The search in a query string value, or null if there's nothing to search
 * for: not a string, blank, or longer than SEARCH_QUERY_MAX_LENGTH
 * (after trimming).
 */
export function parseSearchQuery(raw: unknown): SearchQuery | null {
  if (typeof raw !== "string") return null;
  const text = raw.trim();
  if (!text || text.length > SEARCH_QUERY_MAX_LENGTH) return null;

  if (text.startsWith("#")) {
    const tag = parseHashtag(text);
    if (tag) return { kind: "tag", tag };
  } else if (text.startsWith("@")) {
    const handle = text.slice(1).toLowerCase();
    if (HANDLE_QUERY.test(handle)) return { kind: "user", handle };
  }
  return { kind: "text", text };
}

/** Results for /search: matching people and the first page of posts. */
export type SearchResults = {
  query: SearchQuery;
  /** Empty for tag searches. */
  users: UserListItem[];
  posts: PostsPage;
};

export type TrendingTag = {
  /** Normalized, without "#"; its page is hashtagPath(tag). */
  tag: string;
  /** Posts using it in the period. */
  count: number;
};

/** The most used hashtags: in the last 7 days ("week"), or of all time
 *  ("allTime") when nothing was tagged that week. */
export type TrendingTags = {
  period: "week" | "allTime";
  tags: TrendingTag[];
};
