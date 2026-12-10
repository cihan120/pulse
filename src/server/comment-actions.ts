"use server";

import type { Comment } from "@/lib/comments";
import {
  validateNewComment,
  type NewCommentError,
} from "@/lib/comment-validation";
import { MINUTE } from "@/lib/time";
import { deleteCommentAs, insertComment } from "@/server/comments";
import { getCurrentUser } from "@/server/current-user";
import { isId } from "@/server/ids";
import { expireAfterActivity, postExists } from "@/server/posts";
import { rateLimit } from "@/server/rate-limit";

/** Comments per user per minute. */
const COMMENT_LIMIT = { limit: 10, windowMs: MINUTE };

/** Comment deletions per user per minute. */
const COMMENT_DELETE_LIMIT = { limit: 30, windowMs: MINUTE };

export type AddCommentResult =
  | { ok: true; comment: Comment }
  | {
      ok: false;
      error: "signedOut" | "notFound" | "rateLimited" | NewCommentError;
    };

/**
 * Comments on a post as the signed-in user and returns the saved comment.
 * The body follows the post rules (1 to 500 characters, trimmed). Updates
 * the post's comment count for the commenter now and for others shortly.
 */
export async function addComment(
  postId: string,
  body: string,
): Promise<AddCommentResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "signedOut" };
  if (!isId(postId)) return { ok: false, error: "notFound" };

  const result = validateNewComment(body);
  if (!result.ok) return result;

  // Counted after validation, so fixing a rejected comment doesn't use up the limit.
  if (!rateLimit(`comment:${user.id}`, COMMENT_LIMIT).ok) {
    return { ok: false, error: "rateLimited" };
  }
  if (!(await postExists(postId))) return { ok: false, error: "notFound" };

  const comment = await insertComment(postId, user, result.value);
  expireAfterActivity(user.id, { countsChanged: true });
  return { ok: true, comment };
}

export type DeleteCommentResult =
  | { ok: true }
  | { ok: false; error: "signedOut" | "notFound" | "forbidden" | "rateLimited" };

/** Deletes a comment written by the signed-in user, or any comment on one of
 *  their posts ("forbidden" otherwise). */
export async function deleteComment(
  commentId: string,
): Promise<DeleteCommentResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "signedOut" };
  if (!isId(commentId)) return { ok: false, error: "notFound" };
  if (!rateLimit(`comment-delete:${user.id}`, COMMENT_DELETE_LIMIT).ok) {
    return { ok: false, error: "rateLimited" };
  }

  const outcome = await deleteCommentAs(commentId, user.id);
  if (outcome !== "deleted") return { ok: false, error: outcome };
  expireAfterActivity(user.id, { countsChanged: true });
  return { ok: true };
}
