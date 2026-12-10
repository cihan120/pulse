"use server";

import { updateTag } from "next/cache";
import type { Post } from "@/lib/posts";
import { MINUTE } from "@/lib/time";
import {
  validateNewPost,
  type NewPost,
  type NewPostError,
} from "@/lib/post-validation";
import { getCurrentUser } from "@/server/current-user";
import { insertPost, POSTS_TAG } from "@/server/posts";
import { rateLimit } from "@/server/rate-limit";

/** Posts per user per minute. */
const POST_LIMIT = { limit: 10, windowMs: MINUTE };

export type CreatePostResult =
  | { ok: true; post: Post }
  | { ok: false; error: NewPostError };

/**
 * Publishes a post as the signed-in user ("signedOut" without a session,
 * "rateLimited" past POST_LIMIT). Validation problems come back as
 * { ok: false, error }; anything unexpected (e.g. the database being down)
 * throws. Expires the feed cache, so the response carries the updated page.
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

  const post = await insertPost(user.id, result.value);
  updateTag(POSTS_TAG);
  return { ok: true, post };
}
