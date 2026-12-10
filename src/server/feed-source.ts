import "server-only";
import { parseHashtag } from "@/lib/post-tokens";
import type { FeedSource, PostsPage } from "@/lib/posts";
import { parseSearchQuery } from "@/lib/search";
import { MINUTE } from "@/lib/time";
import {
  getFeedPosts,
  getFollowingFeed,
  getSavedPosts,
  getTagPosts,
  getUserPosts,
} from "@/server/posts";
import { searchPosts } from "@/server/search";
import { parseHandle } from "@/server/users";

/* ---------- Post list sources ----------
   The lists GET /api/posts pages through, named in its query string (see
   postsPageUrl in src/lib/load-more.ts): ?source=forYou, following, saved,
   user&handle=…, tag&tag=… or search&q=…, plus an optional cursor. */

/** Page loads per viewer (or IP when signed out) per minute, for GET
 *  /api/posts and, counted separately, /search: plenty for scrolling and
 *  searching, low enough to stop scripted scraping of search. */
export const POSTS_PAGE_LIMIT = { limit: 120, windowMs: MINUTE };

/** Query parameters each source takes, besides `source` and `cursor`. */
const SOURCE_PARAMS: Record<FeedSource["kind"], string[]> = {
  forYou: [],
  following: [],
  saved: [],
  user: ["handle"],
  tag: ["tag"],
  search: ["q"],
};

function isSourceKind(value: string | null): value is FeedSource["kind"] {
  return value !== null && Object.hasOwn(SOURCE_PARAMS, value);
}

/**
 * The list named by a query string, with its handle, tag or query checked
 * and normalized, or null if the query string is malformed: an unknown
 * source, a parameter missing, repeated or not used by that source, or a
 * value no list could match. The cursor isn't checked here.
 */
export function parseFeedSource(params: URLSearchParams): FeedSource | null {
  const kind = params.get("source");
  if (!isSourceKind(kind)) return null;

  const allowed = new Set(["source", "cursor", ...SOURCE_PARAMS[kind]]);
  for (const key of new Set(params.keys())) {
    if (!allowed.has(key) || params.getAll(key).length > 1) return null;
  }

  switch (kind) {
    case "forYou":
    case "following":
    case "saved":
      return { kind };
    case "user": {
      const handle = parseHandle(params.get("handle"));
      return handle ? { kind, handle } : null;
    }
    case "tag": {
      const tag = parseHashtag(params.get("tag"));
      return tag ? { kind, tag } : null;
    }
    case "search": {
      const q = params.get("q");
      return q !== null && parseSearchQuery(q) ? { kind, q: q.trim() } : null;
    }
  }
}

/**
 * A page of the list for the viewer (null when signed out), after `cursor`
 * (null for the first page). "signedOut" for the lists that need an
 * account (Following and Saved). `source` must come from parseFeedSource.
 */
export async function getPostsPage(
  source: FeedSource,
  viewerId: string | null,
  cursor: string | null,
): Promise<PostsPage | "signedOut"> {
  switch (source.kind) {
    case "forYou":
      return getFeedPosts(viewerId, cursor);
    case "following":
      return viewerId ? getFollowingFeed(viewerId, cursor) : "signedOut";
    case "saved":
      return viewerId ? getSavedPosts(viewerId, cursor) : "signedOut";
    case "user":
      return getUserPosts(source.handle, viewerId, cursor);
    case "tag":
      return getTagPosts(source.tag, viewerId, cursor);
    case "search":
      return searchPosts(source.q, viewerId, cursor);
  }
}
