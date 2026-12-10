import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { sql } from "drizzle-orm";
import { posts } from "@/db/schema";
import type { PostsPage } from "@/lib/posts";
import { parseSearchQuery, type SearchResults } from "@/lib/search";
import {
  getTagPosts,
  LIST_CACHE_LIFE,
  POSTS_TAG,
  readPostsPage,
  viewerPostsTag,
} from "@/server/posts";
import { searchUsers } from "@/server/users";

/* ---------- Search ----------
   Post text is searched with SQLite FTS5 (the posts_fts table, see
   migration 0005), newest first and paged like every other post list.
   People are matched by handle and name prefix (searchUsers). */

/** Words beyond this are ignored. */
const MAX_SEARCH_TERMS = 8;

/** Runs of letters, marks and digits: the characters FTS5's unicode61
 *  tokenizer indexes. Everything else separates words. */
const WORD = /[\p{L}\p{M}\p{N}]+/gu;

/** Shorter words match whole words only. */
const MIN_PREFIX_LENGTH = 2;

const NO_POSTS: PostsPage = { posts: [], nextCursor: null };

/**
 * An FTS5 query for the words in `text`: every word must appear, each as a
 * prefix ("photo" finds "photography") except one-letter words, which
 * match exactly (a prefix query for "a" would scan most of the index). Each word is a quoted string made
 * of word characters only, so nothing the user types is read as FTS5 syntax
 * (quotes, "*", "-", "^", ":", parentheses, AND/OR/NOT/NEAR). Null when
 * there are no words.
 */
export function toFtsQuery(text: string): string | null {
  const words = text.normalize("NFC").match(WORD);
  if (!words) return null;
  return words
    .slice(0, MAX_SEARCH_TERMS)
    .map((word) => ([...word].length >= MIN_PREFIX_LENGTH ? `"${word}"*` : `"${word}"`))
    .join(" ");
}

/** Posts containing the words in `text`, newest first. */
async function searchPostText(
  text: string,
  viewerId: string | null,
  cursor: string | null,
): Promise<PostsPage> {
  "use cache";
  cacheTag(POSTS_TAG);
  if (viewerId) cacheTag(viewerPostsTag(viewerId));
  cacheLife(LIST_CACHE_LIFE);

  const match = toFtsQuery(text);
  if (!match) return NO_POSTS;
  return readPostsPage(viewerId, cursor, {
    where: sql`${posts.id} in (select post_id from posts_fts where posts_fts match ${match})`,
  });
}

/**
 * A page of posts for a search (see SearchQuery): a tag's posts for "#tag",
 * otherwise posts containing the words (for "@name", the name). Empty for
 * a query parseSearchQuery rejects.
 */
export async function searchPosts(
  q: string,
  viewerId: string | null,
  cursor: string | null = null,
): Promise<PostsPage> {
  const query = parseSearchQuery(q);
  if (!query) return NO_POSTS;
  switch (query.kind) {
    case "tag":
      return getTagPosts(query.tag, viewerId, cursor);
    case "user":
      return searchPostText(query.handle, viewerId, cursor);
    case "text":
      return searchPostText(query.text, viewerId, cursor);
  }
}

/**
 * Everything /search shows for `q`: matching people (more of them for an
 * "@" search, none for a tag) and the first page of posts. Null when
 * there's nothing to search for (see parseSearchQuery).
 */
export async function getSearchResults(
  q: string,
  viewerId: string | null,
): Promise<SearchResults | null> {
  const query = parseSearchQuery(q);
  if (!query) return null;
  const people =
    query.kind === "user"
      ? searchUsers(query.handle, viewerId, 10)
      : query.kind === "text"
        ? searchUsers(query.text, viewerId, 3)
        : Promise.resolve([]);
  const [users, postsPage] = await Promise.all([people, searchPosts(q, viewerId, null)]);
  return { query, users, posts: postsPage };
}
