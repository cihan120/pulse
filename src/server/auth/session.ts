import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { cache } from "react";
import { io } from "next/cache";
import { cookies } from "next/headers";
import { eq, lt, or } from "drizzle-orm";
import { sessions, users } from "@/db/schema";
import { db } from "@/server/db";
import {
  SESSION_COOKIE,
  SESSION_MAX_AGE_MS,
  sessionCookieOptions,
} from "@/server/auth/cookie";

/* ---------- Database sessions ----------
   The cookie holds a random 32-byte token; the database stores only its
   SHA-256 hash as sessions.id, so the sessions table alone can't be used to
   sign in. A session lasts 30 days and is extended to a fresh 30 days when
   it's used with less than half of that left. The proxy renews the cookie's
   own lifetime (cookies can't be set while rendering). */

export type SessionUser = {
  id: string;
  name: string;
  handle: string;
  bio: string;
};

export type Session = { expiresAt: Date; user: SessionUser };

/** 32 random bytes, base64url: 43 characters. */
const TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;

function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

/** Looks up a session token, deleting it if expired and extending it if
 *  past its half-life. Null when it isn't a valid, current session. */
async function validateSessionToken(token: string): Promise<Session | null> {
  if (!TOKEN_PATTERN.test(token)) return null;
  const id = hashToken(token);

  const [row] = await db
    .select({
      expiresAt: sessions.expiresAt,
      user: {
        id: users.id,
        name: users.name,
        handle: users.handle,
        bio: users.bio,
      },
    })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(eq(sessions.id, id))
    .limit(1);
  if (!row) return null;

  const now = Date.now();
  if (row.expiresAt.getTime() <= now) {
    await db.delete(sessions).where(eq(sessions.id, id));
    return null;
  }

  let { expiresAt } = row;
  if (expiresAt.getTime() - now < SESSION_MAX_AGE_MS / 2) {
    expiresAt = new Date(now + SESSION_MAX_AGE_MS);
    await db.update(sessions).set({ expiresAt }).where(eq(sessions.id, id));
  }
  return { expiresAt, user: row.user };
}

/**
 * The current request's session, or null when signed out. Reads cookies,
 * so with Cache Components it must run inside a <Suspense> boundary (or a
 * Server Action), never inside "use cache". Deduplicated per render.
 */
export const getSession = cache(async (): Promise<Session | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  // Validation reads the clock and may write (renewal, expiry). io() keeps
  // that out of prerenders, including runtime prefetches where cookies are
  // already readable; during a request it resolves immediately.
  await io();
  return validateSessionToken(token);
});

/**
 * Starts a session for `userId` and sets the cookie. Server Actions and
 * Route Handlers only. Replaces the browser's previous session, if any,
 * and clears out expired sessions while it's at it.
 */
export async function createSession(userId: string): Promise<void> {
  const cookieStore = await cookies();
  const previous = cookieStore.get(SESSION_COOKIE)?.value;
  const token = randomBytes(32).toString("base64url");
  const now = Date.now();

  await db.batch([
    db
      .delete(sessions)
      .where(
        or(
          lt(sessions.expiresAt, new Date(now)),
          previous ? eq(sessions.id, hashToken(previous)) : undefined,
        ),
      ),
    db.insert(sessions).values({
      id: hashToken(token),
      userId,
      expiresAt: new Date(now + SESSION_MAX_AGE_MS),
    }),
  ]);

  cookieStore.set(SESSION_COOKIE, token, sessionCookieOptions());
}

/** Ends the current session (database row and cookie). Server Actions and
 *  Route Handlers only. Safe to call when signed out. */
export async function invalidateSession(): Promise<void> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (token) {
    await db.delete(sessions).where(eq(sessions.id, hashToken(token)));
  }
  cookieStore.delete(SESSION_COOKIE);
}
