import "server-only";
import { asc, eq, sql } from "drizzle-orm";
import { comments, posts, users } from "@/db/schema";
import type { Comment } from "@/lib/comments";
import { db } from "@/server/db";

/** Most comments loaded for one post. Plenty for the demo; a busier app
 *  would paginate. */
const COMMENTS_LIMIT = 200;

/** True if the viewer may delete the comment: they wrote it or the post. */
function viewerCanDelete(viewerId: string | null) {
  if (!viewerId) return sql<boolean>`0`.mapWith(Boolean);
  return sql<boolean>`(${comments.authorId} = ${viewerId} or ${posts.authorId} = ${viewerId})`.mapWith(
    Boolean,
  );
}

/**
 * A post's comments, oldest first, as the viewer (null when signed out)
 * sees them. Uncached, like getPost: the detail page renders per request.
 * Served by the comments_post_id_created_at_idx index.
 */
export async function getComments(
  postId: string,
  viewerId: string | null,
): Promise<Comment[]> {
  const rows = await db
    .select({
      id: comments.id,
      body: comments.body,
      createdAt: comments.createdAt,
      authorName: users.name,
      authorHandle: users.handle,
      canDelete: viewerCanDelete(viewerId),
    })
    .from(comments)
    .innerJoin(users, eq(users.id, comments.authorId))
    .innerJoin(posts, eq(posts.id, comments.postId))
    .where(eq(comments.postId, postId))
    .orderBy(asc(comments.createdAt), asc(comments.id))
    .limit(COMMENTS_LIMIT);

  return rows.map((row) => ({
    id: row.id,
    author: { name: row.authorName, handle: row.authorHandle },
    body: row.body,
    createdAt: row.createdAt.toISOString(),
    canDelete: row.canDelete,
  }));
}

/** Inserts a validated comment (see validateNewComment) and returns it as
 *  its author sees it. The post must exist (checked by the caller; the
 *  foreign key rejects a post deleted in between). */
export async function insertComment(
  postId: string,
  author: { id: string; name: string; handle: string },
  body: string,
): Promise<Comment> {
  const [row] = await db
    .insert(comments)
    .values({ postId, authorId: author.id, body })
    .returning({ id: comments.id, createdAt: comments.createdAt });

  return {
    id: row.id,
    author: { name: author.name, handle: author.handle },
    body,
    createdAt: row.createdAt.toISOString(),
    canDelete: true,
  };
}

/**
 * Deletes a comment if `userId` wrote it or wrote the post it's on.
 * Returns why not otherwise.
 */
export async function deleteCommentAs(
  commentId: string,
  userId: string,
): Promise<"deleted" | "notFound" | "forbidden"> {
  const [row] = await db
    .select({
      authorId: comments.authorId,
      postAuthorId: posts.authorId,
    })
    .from(comments)
    .innerJoin(posts, eq(posts.id, comments.postId))
    .where(eq(comments.id, commentId))
    .limit(1);
  if (!row) return "notFound";
  if (row.authorId !== userId && row.postAuthorId !== userId) return "forbidden";
  await db.delete(comments).where(eq(comments.id, commentId));
  return "deleted";
}
