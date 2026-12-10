import { NextResponse, type NextRequest } from "next/server";
import { loginPath } from "@/lib/safe-redirect";
import { SESSION_COOKIE, sessionCookieOptions } from "@/server/auth/cookie";

/* ---------- Proxy ----------
   Cookie-only work, no database (the proxy runs on every request,
   including prefetches):

   - Optimistic redirect: pages that need an account send visitors without a
     session cookie straight to /login. The real check is in the pages
     (requireCurrentUser), which also catch expired or revoked sessions.
   - Cookie renewal: the session cookie gets a fresh 30-day lifetime on each
     page load, matching the database expiry that getSession slides forward.
     Rendering can't set cookies, so this is the place for it. Document
     loads only: never on Server Action POSTs (which set or clear the
     cookie themselves) or on prefetch/RSC fetches, whose response could
     land after a login and put an old token back. */

const SIGNED_IN_ONLY = ["/create", "/settings", "/saved"];

function needsAccount(pathname: string) {
  return SIGNED_IN_ONLY.some(
    (path) => pathname === path || pathname.startsWith(`${path}/`),
  );
}

export function proxy(request: NextRequest) {
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const { pathname, search } = request.nextUrl;

  if (!token && needsAccount(pathname)) {
    return NextResponse.redirect(
      new URL(loginPath(`${pathname}${search}`), request.url),
    );
  }

  const response = NextResponse.next();
  const isDocumentLoad =
    request.method === "GET" &&
    request.headers.get("sec-fetch-dest") !== "empty" &&
    !request.headers.has("rsc") &&
    !request.headers.has("next-router-prefetch");
  if (token && isDocumentLoad) {
    response.cookies.set(SESSION_COOKIE, token, sessionCookieOptions());
  }
  return response;
}

export const config = {
  // Skip static files and images: build assets, the app icon, public images
  // and uploaded post images (publicly cacheable, so never with Set-Cookie).
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|icon.svg|mock/|images/posts/).*)",
  ],
};
