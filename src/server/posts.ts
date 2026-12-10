import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { desc, eq, sql, type SQL } from "drizzle-orm";
import {
  bookmarks,
  comments,
  likes,
  posts,
  reposts,
  users,
} from "@/db/schema";
import type { Post } from "@/lib/posts";
import type { NewPostImage } from "@/lib/post-validation";
import { db } from "@/server/db";

/** Cache tag for everything derived from posts and their reactions.
 *  Mutations call updateTag(POSTS_TAG). */
export const POSTS_TAG = "posts";

const FEED_LIMIT = 50;

type Reaction = typeof likes | typeof reposts | typeof bookmarks;

/** True if the viewer has reacted to the post; always false when signed out. */
function viewerHas(table: Reaction, viewerId: string | null) {
  if (!viewerId) return sql<boolean>`0`.mapWith(Boolean);
  return sql<boolean>`exists (select 1 from ${table} where ${table.postId} = ${posts.id} and ${table.userId} = ${viewerId})`.mapWith(
    Boolean,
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
  cacheLife({ stale: 30, revalidate: 60, expire: 60 * 60 });

  const rows = await selectPosts(viewerId).limit(FEED_LIMIT);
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

/** Inserts a validated post (see validateNewPost) and returns it. */
export async function insertPost(
  authorId: string,
  input: { body: string; image: NewPostImage | null },
): Promise<Post> {
  const [{ id }] = await db
    .insert(posts)
    .values({
      authorId,
      body: input.body,
      imageSrc: input.image?.src,
      imageAlt: input.image?.alt,
      imageWidth: input.image?.width,
      imageHeight: input.image?.height,
    })
    .returning({ id: posts.id });

  const post = await getPost(id, authorId);
  if (!post) throw new Error(`Post ${id} missing right after insert`);
  return post;
}

