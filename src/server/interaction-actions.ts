"use server";

import { and, eq } from "drizzle-orm";
import { bookmarks, likes, reposts } from "@/db/schema";
import { MINUTE } from "@/lib/time";
import { getCurrentUser } from "@/server/current-user";
import { db } from "@/server/db";
import { isId } from "@/server/ids";
import { expireAfterActivity, postExists } from "@/server/posts";
import { rateLimit } from "@/server/rate-limit";

/** Likes, reposts and saves per user per minute, together. Generous: it only
 *  has to stop scripted toggling, not someone working through the feed. */
const INTERACTION_LIMIT = { limit: 120, windowMs: MINUTE };

export type InteractionError = "signedOut" | "notFound" | "rateLimited";

export type InteractionResult =
  | { ok: true }
  | { ok: false; error: InteractionError };

type Reaction = typeof likes | typeof reposts | typeof bookmarks;

/**
 * Sets the signed-in user's reaction to a post to `on`. Idempotent: setting
 * what's already set changes nothing, so retries and double clicks are safe.
 * A malformed `on` (only possible by bypassing the UI) throws.
 */
async function setReaction(
  table: Reaction,
  postId: unknown,
  on: unknown,
): Promise<InteractionResult> {
  if (typeof on !== "boolean") throw new TypeError("Expected a boolean");

  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "signedOut" };
  if (!isId(postId)) return { ok: false, error: "notFound" };
  if (!rateLimit(`interaction:${user.id}`, INTERACTION_LIMIT).ok) {
    return { ok: false, error: "rateLimited" };
  }
  if (!(await postExists(postId))) return { ok: false, error: "notFound" };

  if (on) {
    // The primary key (user, post) makes a repeat a no-op.
    await db
      .insert(table)
      .values({ userId: user.id, postId })
      .onConflictDoNothing();
  } else {
    await db
      .delete(table)
      .where(and(eq(table.userId, user.id), eq(table.postId, postId)));
  }

  expireAfterActivity(user.id, { countsChanged: table !== bookmarks });
  return { ok: true };
}

/** Likes (`true`) or unlikes (`false`) a post as the signed-in user. */
export async function setLiked(
  postId: string,
  liked: boolean,
): Promise<InteractionResult> {
  return setReaction(likes, postId, liked);
}

/** Reposts or un-reposts a post as the signed-in user. */
export async function setReposted(
  postId: string,
  reposted: boolean,
): Promise<InteractionResult> {
  return setReaction(reposts, postId, reposted);
}

/** Saves (bookmarks) or unsaves a post for the signed-in user. */
export async function setSaved(
  postId: string,
  saved: boolean,
): Promise<InteractionResult> {
  return setReaction(bookmarks, postId, saved);
}
