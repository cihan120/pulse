import type { FeedSource, PostsPage } from "@/lib/posts";

/* ---------- Loading more posts ----------
   Client side of GET /api/posts (src/app/api/posts/route.ts). A page
   renders the first page of a list on the server, with its nextCursor;
   the browser asks for each page after that with fetchPostsPage. */

/** Why a page didn't load. "network" covers failed requests and unexpected
 *  responses (e.g. a server error). */
export type PostsPageErrorCode =
  | "badRequest"
  | "badCursor"
  | "signedOut"
  | "rateLimited"
  | "network";

export class PostsPageError extends Error {
  constructor(readonly code: PostsPageErrorCode) {
    super(`Couldn't load posts (${code})`);
    this.name = "PostsPageError";
  }
}

/** The URL of a page of `source` after `cursor` (null: the first page). */
export function postsPageUrl(source: FeedSource, cursor: string | null): string {
  const params = new URLSearchParams({ source: source.kind });
  if (source.kind === "user") params.set("handle", source.handle);
  if (source.kind === "tag") params.set("tag", source.tag);
  if (source.kind === "search") params.set("q", source.q);
  if (cursor !== null) params.set("cursor", cursor);
  return `/api/posts?${params}`;
}

const KNOWN_ERRORS = new Set<string>(["badRequest", "badCursor", "signedOut", "rateLimited"]);

/**
 * Loads the page of `source` after `cursor`. Throws a PostsPageError when
 * it can't (an AbortError if `signal` aborts it). For "signedOut", the
 * session ended since the page loaded: send the viewer to log in.
 */
export async function fetchPostsPage(
  source: FeedSource,
  cursor: string | null,
  { signal }: { signal?: AbortSignal } = {},
): Promise<PostsPage> {
  let response: Response;
  try {
    response = await fetch(postsPageUrl(source, cursor), {
      signal,
      headers: { Accept: "application/json" },
    });
  } catch (cause) {
    if (signal?.aborted) throw cause;
    throw new PostsPageError("network");
  }
  const body: unknown = await response.json().catch(() => null);
  if (response.ok && body) return body as PostsPage;

  const code =
    body && typeof body === "object" && "error" in body ? String(body.error) : "";
  throw new PostsPageError(
    KNOWN_ERRORS.has(code) ? (code as PostsPageErrorCode) : "network",
  );
}
