/* ---------- Post-login redirect target ----------
   The `next` parameter (e.g. /login?next=/create) comes from the URL, so it
   must never send the user to another site. Only same-origin relative paths
   are accepted; anything else falls back to the home page. */

const MAX_LENGTH = 512;

/** Pages that make no sense to land on after signing in. */
const AUTH_PAGES = ["/login", "/signup"];

/** A safe local path from an untrusted value, or `fallback`. */
export function safeRedirectPath(value: unknown, fallback = "/"): string {
  if (typeof value !== "string" || value.length > MAX_LENGTH) return fallback;
  // One leading slash: "//evil.com" is protocol-relative, and browsers
  // treat "\" like "/", so "/\evil.com" is too. Control characters (tabs,
  // newlines) are stripped by URL parsers and could hide either trick.
  if (!value.startsWith("/") || value.startsWith("//")) return fallback;
  if (value.includes("\\") || /\p{Cc}/u.test(value)) return fallback;

  // Resolve against a dummy origin: anything that lands elsewhere is rejected.
  const base = "http://localhost";
  let url: URL;
  try {
    url = new URL(value, base);
  } catch {
    return fallback;
  }
  if (url.origin !== base) return fallback;
  if (AUTH_PAGES.some((page) => url.pathname === page || url.pathname.startsWith(`${page}/`))) {
    return fallback;
  }
  // Check the normalized result too: dot segments collapse, so "/.//evil.com"
  // passes the checks above but resolves to the protocol-relative "//evil.com".
  const path = `${url.pathname}${url.search}${url.hash}`;
  if (path.startsWith("//") || path.startsWith("/\\")) return fallback;
  return path;
}

/** `page` with a `next` parameter for `path` (left out for home). */
function withNext(page: string, path: string): string {
  const next = safeRedirectPath(path, "");
  return next && next !== "/" ? `${page}?next=${encodeURIComponent(next)}` : page;
}

/** The login URL that returns to `path` afterwards. */
export function loginPath(path: string): string {
  return withNext("/login", path);
}

/** The sign-up URL that returns to `path` afterwards. */
export function signupPath(path: string): string {
  return withNext("/signup", path);
}
