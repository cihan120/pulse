"use server";

import { updateTag } from "next/cache";
import { MINUTE } from "@/lib/time";
import {
  validateNewPost,
  type NewPost,
  type NewPostError,
} from "@/lib/post-validation";
import { getCurrentUser } from "@/server/current-user";
import { isId } from "@/server/ids";
import { deletePostAsAuthor, insertPost, POSTS_TAG } from "@/server/posts";
import { rateLimit } from "@/server/rate-limit";

/** Posts per user per minute. */
const POST_LIMIT = { limit: 10, windowMs: MINUTE };

/** Post deletions per user per minute. */
const DELETE_LIMIT = { limit: 30, windowMs: MINUTE };

export type CreatePostResult =
  | { ok: true; id: string }
  | { ok: false; error: NewPostError };

/**
 * Publishes a post as the signed-in user ("signedOut" without a session,
 * "rateLimited" past POST_LIMIT) and returns its id. Validation problems
 * come back as { ok: false, error }; anything unexpected (e.g. the database
 * being down) throws. Expires the feed cache for everyone, so the response
 * carries the updated page.
 */
export async function createPost(input: NewPost): Promise<CreatePostResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "signedOut" };

  // Arguments arrive straight from the client: check them, don't trust the type.
  const result = validateNewPost(input);
  if (!result.ok) return result;

  // Counted after validation, so fixing a rejected post doesn't use up the limit.
  if (!rateLimit(`post:${user.id}`, POST_LIMIT).ok) {
    return { ok: false, error: "rateLimited" };
  }

  const id = await insertPost(user.id, result.value);
  updateTag(POSTS_TAG);
  return { ok: true, id };
}

export type DeletePostResult =
  | { ok: true }
  | { ok: false; error: "signedOut" | "notFound" | "forbidden" | "rateLimited" };

/**
 * Deletes one of the signed-in user's own posts ("forbidden" for anyone
 * else's), with its image, reactions and comments. Expires the feed cache
 * for everyone. On the post's own page, navigate away after it succeeds:
 * re-rendering that page now hits notFound(). A post that's already gone
 * (e.g. deleted in another tab) is "notFound", and the feed cache is
 * expired too, so the response drops the stale post from the page.
 */
export async function deletePost(postId: string): Promise<DeletePostResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "signedOut" };
  if (!isId(postId)) return { ok: false, error: "notFound" };
  if (!rateLimit(`post-delete:${user.id}`, DELETE_LIMIT).ok) {
    return { ok: false, error: "rateLimited" };
  }

  const outcome = await deletePostAsAuthor(postId, user.id);
  if (outcome === "forbidden") return { ok: false, error: outcome };
  updateTag(POSTS_TAG);
  return outcome === "deleted" ? { ok: true } : { ok: false, error: outcome };
}
