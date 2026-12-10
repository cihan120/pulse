import "server-only";
import { isId } from "@/server/ids";

/* ---------- Page cursors ----------
   Post lists are paged by keyset: a cursor is the sort position of the last
   post on a page, (time in ms, post id), and the next page is everything
   strictly after it in (time desc, id desc) order. Unlike an offset, it
   stays correct when posts are added or deleted between page loads. The
   time is the list's own: when the post was published, or saved for the
   Saved list. Cursors are opaque to the client (base64url of "<ms>.<id>")
   and checked before use. */

export type PageCursor = { time: number; id: string };

/** Longest encoded cursor: 15 digits, ".", a 36-character id, in base64url. */
const MAX_CURSOR_LENGTH = 72;
const CURSOR_TEXT = /^(\d{1,15})\.(.{36})$/;

export function encodeCursor(cursor: PageCursor): string {
  return Buffer.from(`${cursor.time}.${cursor.id}`).toString("base64url");
}

/** The cursor in `raw`, or null if it isn't one this server could have issued. */
export function decodeCursor(raw: unknown): PageCursor | null {
  if (typeof raw !== "string" || raw.length > MAX_CURSOR_LENGTH) return null;
  const match = CURSOR_TEXT.exec(Buffer.from(raw, "base64url").toString("utf8"));
  if (!match || !isId(match[2])) return null;
  const cursor = { time: Number(match[1]), id: match[2] };
  // Base64url decoding skips stray characters; only the exact encoding counts.
  return encodeCursor(cursor) === raw ? cursor : null;
}
