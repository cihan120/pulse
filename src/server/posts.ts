import "server-only";
import { cacheLife, cacheTag, revalidateTag, updateTag } from "next/cache";
import {
  and,
  asc,
  count,
  desc,
  eq,
  gte,
  inArray,
  max,
  or,
  sql,
  type SQL,
} from "drizzle-orm";
import type { SQLiteColumn } from "drizzle-orm/sqlite-core";
import { postTagRows } from "@/db/post-tags";
import {
  bookmarks,
  comments,
  follows,
  likes,
  postImages,
  posts,
  postTags,
  reposts,
  users,
} from "@/db/schema";
import { POSTS_PAGE_SIZE, type Post, type PostsPage } from "@/lib/posts";
import type { NewPostImage } from "@/lib/post-validation";
import type { TrendingTag, TrendingTags } from "@/lib/search";
import { DAY } from "@/lib/time";
import { decodeCursor, encodeCursor } from "@/server/cursor";
import { db } from "@/server/db";
import { boolColumn, falseColumn, isViewerColumn } from "@/server/sql";

/** Cache tag for everything derived from posts and their reactions
 *  (including their authors' names, hashtags and search results), for
 *  every viewer. Creating or deleting a post expires it right away
 *  (updateTag); a reaction or comment only marks it stale
 *  (revalidateTag(POSTS_TAG, "max")), since other viewers can see a count
 *  a moment late. */
export const POSTS_TAG = "posts";

/** Cache tag for one viewer's copies of post lists (including their Saved
 *  list). Expired right away (updateTag) when that viewer reacts, saves or
 *  comments, so they always see their own change, including after a
 *  reload. */
export function viewerPostsTag(viewerId: string) {
  return `posts:viewer:${viewerId}`;
}

/**
 * Cache invalidation after a viewer's own activity (a reaction or a
 * comment), for Server Actions. Their own feed entry expires now, which also
 * re-renders the current route in the action's response; everyone else's is
 * marked stale and refreshes in the background on their next visit.
 * `countsChanged` is false for bookmarks, which only the viewer sees.
 */
export function expireAfterActivity(
  viewerId: string,
  { countsChanged }: { countsChanged: boolean },
) {
  updateTag(viewerPostsTag(viewerId));
  if (countsChanged) revalidateTag(POSTS_TAG, "max");
}

/** URL of an uploaded image, served by src/app/images/posts/[id]/route.ts. */
export function postImagePath(postId: string) {
  return `/images/posts/${postId}`;
}

/** Lifetime of cached post lists. Tags expire them on writes; the short
 *  revalidate period also picks up writes from other server instances. */
export const LIST_CACHE_LIFE = { stale: 30, revalidate: 60, expire: 60 * 60 };

type Reaction = typeof likes | typeof reposts | typeof bookmarks;

/** True if the viewer has reacted to the post; always false when signed out. */
function viewerHas(table: Reaction, viewerId: string | null) {
  if (!viewerId) return falseColumn();
  return boolColumn(
    sql`exists (select 1 from ${table} where ${table.postId} = ${posts.id} and ${table.userId} = ${viewerId})`,
  );
}

/** Posts with their author, counts and the viewer's reactions. Counts and
 *  flags are correlated subqueries, each an index lookup per post.
 *  `sortTime` is the time the list is ordered by (see PostList), selected
 *  for the page cursor. */
function selectPosts(
  viewerId: string | null,
  sortTime: SQLiteColumn = posts.createdAt,
) {
  return db
    .select({
      id: posts.id,
      body: posts.body,
      createdAt: posts.createdAt,
      imageSrc: posts.imageSrc,
      imageAlt: posts.imageAlt,
      imageWidth: posts.imageWidth,
      imageHeight: posts.imageHeight,
      authorName: users.name,
      authorHandle: users.handle,
      likes: db.$count(likes, eq(likes.postId, posts.id)),
      comments: db.$count(comments, eq(comments.postId, posts.id)),
      reposts: db.$count(reposts, eq(reposts.postId, posts.id)),
      liked: viewerHas(likes, viewerId),
      reposted: viewerHas(reposts, viewerId),
      saved: viewerHas(bookmarks, viewerId),
      isOwn: isViewerColumn(posts.authorId, viewerId),
      sortTime: sql<number>`${sortTime}`,
    })
    .from(posts)
    .innerJoin(users, eq(users.id, posts.authorId))
    .$dynamic();
}

type PostRow = Awaited<ReturnType<typeof selectPosts>>[number];

function toPost(row: PostRow): Post {
  const { imageSrc, imageAlt, imageWidth, imageHeight } = row;
  return {
    id: row.id,
    author: { name: row.authorName, handle: row.authorHandle },
    createdAt: row.createdAt.toISOString(),
    body: row.body,
    ...(imageSrc !== null &&
      imageAlt !== null &&
      imageWidth !== null &&
      imageHeight !== null && {
        image: {
          src: imageSrc,
          alt: imageAlt,
          width: imageWidth,
          height: imageHeight,
        },
      }),
    counts: { likes: row.likes, comments: row.comments, reposts: row.reposts },
    liked: row.liked,
    reposted: row.reposted,
    saved: row.saved,
    isOwn: row.isOwn,
  };
}

/* ---------- Paged post lists ----------
   Every list is read a page at a time, newest first, by keyset (see
   src/server/cursor.ts): POSTS_PAGE_SIZE posts, plus one more to tell
   whether there's a next page. Each list function is cached per viewer and
   per cursor. The first page is what pages render, so it's the busy entry;
   later pages are keyed by their cursor, which is a fixed position, so a
   cached later page stays right until a write expires the tags, exactly like
   the first. All of them carry POSTS_TAG (new or deleted posts, reaction
   counts, names) and the viewer's tag (their own reactions and saves). */

/** What a list is ordered by when it isn't the post's own time: a table
 *  joined to posts whose (time, post id) index gives the order. */
type ListOrder = {
  join: typeof bookmarks | typeof postTags;
  on: SQL;
  time: SQLiteColumn;
  id: SQLiteColumn;
};

/**
 * One page of posts matching `where` (all posts if omitted), newest first
 * by the post's time or by `order`, after `cursor`. A cursor that doesn't
 * decode (garbage, or tampered with) reads the first page; the route
 * handler rejects those before they get here.
 */
export async function readPostsPage(
  viewerId: string | null,
  cursor: string | null,
  { where, order }: { where?: SQL; order?: ListOrder } = {},
): Promise<PostsPage> {
  const time = order?.time ?? posts.createdAt;
  const id = order?.id ?? posts.id;
  const after = cursor === null ? null : decodeCursor(cursor);

  let query = selectPosts(viewerId, time);
  if (order) query = query.innerJoin(order.join, order.on);
  const rows = await query
    .where(
      and(
        where,
        // Row values compare (time, id) as a pair, and SQLite reads them
        // straight from the (…, time, id) indexes.
        after ? sql`(${time}, ${id}) < (${after.time}, ${after.id})` : undefined,
      ),
    )
    .orderBy(desc(time), desc(id))
    .limit(POSTS_PAGE_SIZE + 1);

  const hasMore = rows.length > POSTS_PAGE_SIZE;
  const page = hasMore ? rows.slice(0, POSTS_PAGE_SIZE) : rows;
  const last = page.at(-1);
  return {
    posts: page.map(toPost),
    nextCursor:
      hasMore && last ? encodeCursor({ time: last.sortTime, id: last.id }) : null,
  };
}

/** Tags a cached post list for the viewer (see the section comment). */
function tagPostList(viewerId: string | null) {
  cacheTag(POSTS_TAG);
  if (viewerId) cacheTag(viewerPostsTag(viewerId));
  cacheLife(LIST_CACHE_LIFE);
}

/**
 * The home feed for a viewer (null when signed out): posts from everyone,
 * newest first, a page at a time (`cursor` from the previous page, or null
 * for the first).
 */
export async function getFeedPosts(
  viewerId: string | null,
  cursor: string | null = null,
): Promise<PostsPage> {
  "use cache";
  tagPostList(viewerId);
  return readPostsPage(viewerId, cursor);
}

/**
 * The "Following" home feed: posts by people the viewer follows, plus their
 * own, newest first. Reposts aren't included. Following or unfollowing
 * someone expires the viewer's tag.
 */
export async function getFollowingFeed(
  viewerId: string,
  cursor: string | null = null,
): Promise<PostsPage> {
  "use cache";
  tagPostList(viewerId);

  // One index range per followed author (posts_author_id_created_at_id_idx),
  // merged and sorted: fine while people follow hundreds, not millions.
  const followed = db
    .select({ id: follows.followingId })
    .from(follows)
    .where(eq(follows.followerId, viewerId));
  return readPostsPage(viewerId, cursor, {
    where: or(eq(posts.authorId, viewerId), inArray(posts.authorId, followed)),
  });
}

/**
 * A user's posts (by normalized handle), newest first, as the viewer (null
 * when signed out) sees them. Empty for an unknown handle.
 */
export async function getUserPosts(
  handle: string,
  viewerId: string | null,
  cursor: string | null = null,
): Promise<PostsPage> {
  "use cache";
  tagPostList(viewerId);
  return readPostsPage(viewerId, cursor, { where: eq(users.handle, handle) });
}

/**
 * The viewer's saved posts, most recently saved first (by bookmark time,
 * from bookmarks_user_id_created_at_post_id_idx). Saving or unsaving
 * expires the viewer's tag, so the list is current for them right away.
 */
export async function getSavedPosts(
  viewerId: string,
  cursor: string | null = null,
): Promise<PostsPage> {
  "use cache";
  tagPostList(viewerId);
  return readPostsPage(viewerId, cursor, {
    order: {
      join: bookmarks,
      on: and(eq(bookmarks.postId, posts.id), eq(bookmarks.userId, viewerId))!,
      time: bookmarks.createdAt,
      id: bookmarks.postId,
    },
  });
}

/**
 * Posts tagged with a hashtag (normalized, see parseHashtag), newest first,
 * from post_tags_tag_created_at_post_id_idx. New posts expire POSTS_TAG,
 * so they show up on their tags' pages right away.
 */
export async function getTagPosts(
  tag: string,
  viewerId: string | null,
  cursor: string | null = null,
): Promise<PostsPage> {
  "use cache";
  tagPostList(viewerId);
  return readPostsPage(viewerId, cursor, {
    order: {
      join: postTags,
      on: and(eq(postTags.postId, posts.id), eq(postTags.tag, tag))!,
      time: postTags.createdAt,
      id: postTags.postId,
    },
  });
}

/** How far back "trending" looks. */
const TRENDING_PERIOD = 7 * DAY;
/** Most trending tags in one request. */
const TRENDING_MAX = 10;

/** The most used tags since `since` (or ever): most posts first, then the
 *  most recently used, then by name. */
function topTags(limit: number, since?: Date): Promise<TrendingTag[]> {
  return db
    .select({ tag: postTags.tag, count: count() })
    .from(postTags)
    .where(since ? gte(postTags.createdAt, since) : undefined)
    .groupBy(postTags.tag)
    .orderBy(desc(count()), desc(max(postTags.createdAt)), asc(postTags.tag))
    .limit(limit);
}

/**
 * Trending hashtags for the sidebar: the most used in the last 7 days, or of
 * all time if nothing was tagged that week. The same for every viewer.
 * Counts every tag use in the period (one pass over the tag index), which
 * suits a small community; a large one would keep running counts.
 */
export async function getTrendingTags(limit = 5): Promise<TrendingTags> {
  "use cache";
  cacheTag(POSTS_TAG);
  cacheLife(LIST_CACHE_LIFE);

  const size = Math.min(Math.max(Math.trunc(limit) || 1, 1), TRENDING_MAX);
  const recent = await topTags(size, new Date(Date.now() - TRENDING_PERIOD));
  if (recent.length > 0) return { period: "week", tags: recent };
  return { period: "allTime", tags: await topTags(size) };
}

/** One post as the viewer sees it, or null if it doesn't exist. Uncached. */
export async function getPost(
  postId: string,
  viewerId: string | null,
): Promise<Post | null> {
  const [row] = await selectPosts(viewerId)
    .where(eq(posts.id, postId))
    .limit(1);
  return row ? toPost(row) : null;
}

/** True if a post with this id exists. */
export async function postExists(postId: string): Promise<boolean> {
  const [row] = await db
    .select({ id: posts.id })
    .from(posts)
    .where(eq(posts.id, postId))
    .limit(1);
  return row !== undefined;
}

/** Splits a validated data URL (see validateNewPost) into its type and bytes. */
function decodeDataUrl(src: string) {
  const comma = src.indexOf(",");
  const mime = src.slice("data:".length, src.indexOf(";"));
  return { mime, bytes: Buffer.from(src.slice(comma + 1), "base64") };
}

/**
 * Inserts a validated post (see validateNewPost) and returns its id, in one
 * transaction with its hashtags (post_tags) and, for an image, its bytes
 * (post_images, which the post links to by URL). The search index
 * (posts_fts) is filled by a trigger.
 */
export async function insertPost(
  authorId: string,
  input: { body: string; image: NewPostImage | null },
): Promise<string> {
  const id = crypto.randomUUID();
  const createdAt = new Date();
  const { image } = input;
  const tagRows = postTagRows({ id, body: input.body, createdAt });

  await db.batch([
    db.insert(posts).values({
      id,
      authorId,
      body: input.body,
      imageSrc: image ? postImagePath(id) : undefined,
      imageAlt: image?.alt,
      imageWidth: image?.width,
      imageHeight: image?.height,
      createdAt,
    }),
    ...(tagRows.length > 0 ? [db.insert(postTags).values(tagRows)] : []),
    ...(image
      ? [db.insert(postImages).values({ postId: id, ...decodeDataUrl(image.src) })]
      : []),
  ]);
  return id;
}

/**
 * Deletes a post if `authorId` wrote it; its image, reactions and comments
 * go with it (foreign key cascade). Returns why not otherwise.
 */
export async function deletePostAsAuthor(
  postId: string,
  authorId: string,
): Promise<"deleted" | "notFound" | "forbidden"> {
  const [row] = await db
    .select({ authorId: posts.authorId })
    .from(posts)
    .where(eq(posts.id, postId))
    .limit(1);
  if (!row) return "notFound";
  if (row.authorId !== authorId) return "forbidden";
  await db.delete(posts).where(eq(posts.id, postId));
  return "deleted";
}

/** An uploaded image's type and bytes, or null if the post has none. */
export async function getPostImage(
  postId: string,
): Promise<{ mime: string; bytes: Buffer } | null> {
  const [row] = await db
    .select({ mime: postImages.mime, bytes: postImages.bytes })
    .from(postImages)
    .where(eq(postImages.postId, postId))
    .limit(1);
  return row ?? null;
}
