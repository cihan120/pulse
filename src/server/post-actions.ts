"use server";

import { updateTag } from "next/cache";
import type { Post } from "@/lib/posts";
import {
  validateNewPost,
  type NewPost,
  type NewPostError,
} from "@/lib/post-validation";
import { getCurrentUser } from "@/server/current-user";
import { insertPost, POSTS_TAG } from "@/server/posts";

export type CreatePostResult =
  | { ok: true; post: Post }
  | { ok: false; error: NewPostError };

/**
 * Publishes a post as the signed-in user. Validation problems come back as
 * { ok: false, error }; anything unexpected (e.g. the database being down)
 * throws. Expires the feed cache, so the response carries the updated page.
 */
export async function createPost(input: NewPost): Promise<CreatePostResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "signedOut" };

  // Arguments arrive straight from the client: check them, don't trust the type.
  const result = validateNewPost(input);
  if (!result.ok) return result;

  const post = await insertPost(user.id, result.value);
  updateTag(POSTS_TAG);
  return { ok: true, post };
}
