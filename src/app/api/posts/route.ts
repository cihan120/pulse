import type { NextRequest } from "next/server";
import { getCurrentUser } from "@/server/current-user";
import { decodeCursor } from "@/server/cursor";
import { getPostsPage, parseFeedSource, POSTS_PAGE_LIMIT } from "@/server/feed-source";
import { clientIp, rateLimit } from "@/server/rate-limit";

/* ---------- GET /api/posts ----------
   The next page of a post list, for "load more" and infinite scroll:
   ?source=…&cursor=… (see postsPageUrl in src/lib/load-more.ts), answered
   with a PostsPage as JSON. A Route Handler rather than a Server Action:
   it's a read, and Server Actions are dispatched one at a time per client,
   so a page load would wait behind (and hold up) likes and saves. A GET
   also can't change anything, so the cross-site request rules for Server
   Actions don't apply; browsers won't let other sites read the response
   (no CORS headers).

   Errors are { error } with: 400 "badRequest" (unknown source, missing or
   invalid handle, tag or query, unexpected parameters), 400 "badCursor"
   (a cursor this server didn't issue), 401 "signedOut" (Following and
   Saved), 429 "rateLimited" (with Retry-After). */

/** Personal data (the viewer's likes and saves): never stored by caches. */
const NO_STORE = { "Cache-Control": "private, no-store" };

function error(status: number, code: string, headers: HeadersInit = {}) {
  return Response.json({ error: code }, { status, headers: { ...NO_STORE, ...headers } });
}

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const source = parseFeedSource(params);
  if (!source) return error(400, "badRequest");

  const cursor = params.get("cursor");
  if (cursor !== null && !decodeCursor(cursor)) return error(400, "badCursor");

  const viewer = await getCurrentUser();
  const limit = rateLimit(`posts-page:${viewer?.id ?? await clientIp()}`, POSTS_PAGE_LIMIT);
  if (!limit.ok) {
    return error(429, "rateLimited", {
      "Retry-After": String(Math.ceil(limit.retryAfterMs / 1000)),
    });
  }

  const page = await getPostsPage(source, viewer?.id ?? null, cursor);
  if (page === "signedOut") return error(401, "signedOut");
  return Response.json(page, { headers: NO_STORE });
}
