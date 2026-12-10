import { POST_MAX_LENGTH, postLength } from "@/lib/post-length";

/* ---------- New comment validation ----------
   Same length rule as posts: 1 to 500 characters (graphemes) after
   trimming. Pure, so the server enforces it and the client can reuse it. */

export const COMMENT_MAX_LENGTH = POST_MAX_LENGTH;

export type NewCommentError = "emptyBody" | "bodyTooLong";

export type NewCommentValidation =
  | { ok: true; value: string }
  | { ok: false; error: NewCommentError };

/** Quick reject before counting graphemes in an oversized string. */
const MAX_BODY_CODE_UNITS = COMMENT_MAX_LENGTH * 20;

/** Checks a comment body and returns it trimmed. */
export function validateNewComment(body: unknown): NewCommentValidation {
  if (typeof body !== "string") return { ok: false, error: "emptyBody" };
  if (body.length > MAX_BODY_CODE_UNITS) return { ok: false, error: "bodyTooLong" };
  const trimmed = body.trim();
  const length = postLength(trimmed);
  if (length === 0) return { ok: false, error: "emptyBody" };
  if (length > COMMENT_MAX_LENGTH) return { ok: false, error: "bodyTooLong" };
  return { ok: true, value: trimmed };
}
