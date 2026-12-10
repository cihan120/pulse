import "server-only";
import { cacheLife, cacheTag, revalidateTag, updateTag } from "next/cache";
import { desc, eq, inArray, or, sql, type SQL } from "drizzle-orm";
import {
  bookmarks,
  comments,
  follows,
  likes,
  postImages,
  posts,
  reposts,
  users,
} from "@/db/schema";
import type { Post } from "@/lib/posts";
import type { NewPostImage } from "@/lib/post-validation";
import { db } from "@/server/db";
import { boolColumn, falseColumn, isViewerColumn } from "@/server/sql";

/** Cache tag for everything derived from posts and their reactions
 *  (including their authors' names), for every viewer. Creating or deleting a post expires it right away
 *  (updateTag); a reaction or comment only marks it stale
 *  (revalidateTag(POSTS_TAG, "max")), since other viewers can see a count
 *  a moment late. */
export const POSTS_TAG = "posts";

/** Cache tag for one viewer's copy of the feed. Expired right away
 *  (updateTag) when that viewer reacts or comments, so they always see
 *  their own change, including after a reload. */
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

const FEED_LIMIT = 50;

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
 *  flags are correlated subqueries, each an index lookup per post. */
function selectPosts(viewerId: string | null, where?: SQL) {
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
    })
    .from(posts)
    .innerJoin(users, eq(users.id, posts.authorId))
    .where(where)
    .orderBy(desc(posts.createdAt), desc(posts.id));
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

/**
 * The home feed for a viewer (null when signed out): the newest posts from
 * everyone, newest first. Cached per viewer and invalidated through
 * POSTS_TAG; the short lifetime also picks up writes from other server
 * instances.
 */
export async function getFeedPosts(viewerId: string | null): Promise<Post[]> {
  "use cache";
  cacheTag(POSTS_TAG);
  if (viewerId) cacheTag(viewerPostsTag(viewerId));
  cacheLife(LIST_CACHE_LIFE);

  const rows = await selectPosts(viewerId).limit(FEED_LIMIT);
  return rows.map(toPost);
}

/**
 * The "Following" home feed: the newest posts by people the viewer follows,
 * plus their own, newest first. Reposts aren't included. Cached per viewer
 * with the same tags as the home feed: a new post expires POSTS_TAG, and
 * following or unfollowing someone expires the viewer's tag.
 */
export async function getFollowingFeed(viewerId: string): Promise<Post[]> {
  "use cache";
  cacheTag(POSTS_TAG, viewerPostsTag(viewerId));
  cacheLife(LIST_CACHE_LIFE);

  // One index range per followed author (posts_author_id_created_at_idx),
  // merged and sorted: fine while people follow hundreds, not millions.
  const followed = db
    .select({ id: follows.followingId })
    .from(follows)
    .where(eq(follows.followerId, viewerId));
  const rows = await selectPosts(
    viewerId,
    or(eq(posts.authorId, viewerId), inArray(posts.authorId, followed)),
  ).limit(FEED_LIMIT);
  return rows.map(toPost);
}

/**
 * A user's posts (by normalized handle), newest first, as the viewer (null
 * when signed out) sees them. Empty for an unknown handle. Cached and tagged
 * like the home feed, so new posts, reactions and name changes reach it the
 * same way.
 */
export async function getUserPosts(
  handle: string,
  viewerId: string | null,
): Promise<Post[]> {
  "use cache";
  cacheTag(POSTS_TAG);
  if (viewerId) cacheTag(viewerPostsTag(viewerId));
  cacheLife(LIST_CACHE_LIFE);

  const rows = await selectPosts(viewerId, eq(users.handle, handle)).limit(
    FEED_LIMIT,
  );
  return rows.map(toPost);
}

/** One post as the viewer sees it, or null if it doesn't exist. Uncached. */
export async function getPost(
  postId: string,
  viewerId: string | null,
): Promise<Post | null> {
  const [row] = await selectPosts(viewerId, eq(posts.id, postId)).limit(1);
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
 * Inserts a validated post (see validateNewPost) and returns its id. An
 * image's bytes go to post_images and the post links to them by URL; both
 * rows are written in one transaction.
 */
export async function insertPost(
  authorId: string,
  input: { body: string; image: NewPostImage | null },
): Promise<string> {
  const id = crypto.randomUUID();
  const { image } = input;
  const insertRow = db.insert(posts).values({
    id,
    authorId,
    body: input.body,
    imageSrc: image ? postImagePath(id) : undefined,
    imageAlt: image?.alt,
    imageWidth: image?.width,
    imageHeight: image?.height,
  });

  if (image) {
    await db.batch([
      insertRow,
      db.insert(postImages).values({ postId: id, ...decodeDataUrl(image.src) }),
    ]);
  } else {
    await insertRow;
  }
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
