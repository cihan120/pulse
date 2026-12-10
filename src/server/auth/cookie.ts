/* ---------- Session cookie settings ----------
   Shared by the session code and the proxy (which renews the cookie), so
   no "server-only" import or database access here. */

import { DAY } from "@/lib/time";

export const SESSION_COOKIE = "pulse_session";

/** Sessions last 30 days, renewed while in use (see session.ts). */
export const SESSION_MAX_AGE_MS = 30 * DAY;

export function sessionCookieOptions() {
  return {
    httpOnly: true,
    // Plain http on localhost in development.
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_MAX_AGE_MS / 1000,
  } as const;
}
