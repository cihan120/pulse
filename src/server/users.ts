import "server-only";
import { cacheLife, cacheTag, revalidateTag, updateTag } from "next/cache";
import {
  and,
  asc,
  desc,
  eq,
  exists,
  like,
  ne,
  not,
  or,
  sql,
  type SQL,
} from "drizzle-orm";
import { alias } from "drizzle-orm/sqlite-core";
import { follows, posts, users } from "@/db/schema";
import {
  HANDLE_MIN_LENGTH,
  HANDLE_PATTERN,
  normalizeHandle,
} from "@/lib/auth-validation";
import type { ProfileInput } from "@/lib/profile-validation";
import type { Profile, UserListItem } from "@/lib/users";
import { db } from "@/server/db";
import { boolColumn, falseColumn, isViewerColumn } from "@/server/sql";
import {
  LIST_CACHE_LIFE,
  POSTS_TAG,
  viewerPostsTag,
} from "@/server/posts";

/* ---------- Users, profiles and follows ----------
   Profiles, follower lists and suggestions are cached per viewer, like the
   feed, under two tags: USERS_TAG for everyone's copies and
   viewerUsersTag(id) for one viewer's. A profile also carries POSTS_TAG,
   because it shows a post count. See expireAfterFollow and
   expireAfterProfileEdit for what each write expires. */

/** Cache tag for everything showing users: names, bios, follow counts and
 *  relationships, for every viewer. */
export const USERS_TAG = "users";

/** Cache tag for one viewer's copies of profiles and user lists. */
export function viewerUsersTag(viewerId: string) {
  return `users:viewer:${viewerId}`;
}

/** Most users in a followers or following list. A busier app would paginate. */
export const USER_LIST_LIMIT = 100;

/** Most suggestions in one request. */
const SUGGESTIONS_MAX = 10;

/** Longest handle a lookup accepts. Longer than sign-up allows
 *  (HANDLE_MAX_LENGTH): accounts created another way, such as the seeded
 *  demo data, can have longer handles. */
const LOOKUP_HANDLE_MAX_LENGTH = 64;

/**
 * A handle from a URL or the client, normalized (case-insensitive, leading
 * "@" dropped), or null if it can't belong to any account. Doesn't check
 * reserved handles: only whether a lookup could match.
 */
export function parseHandle(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const handle = normalizeHandle(raw);
  return handle.length >= HANDLE_MIN_LENGTH &&
    handle.length <= LOOKUP_HANDLE_MAX_LENGTH &&
    HANDLE_PATTERN.test(handle)
    ? handle
    : null;
}

/** The viewer's own follows, for "does the viewer follow this user". */
const viewerFollows = alias(follows, "viewer_follows");

/** A user id: a value, or the user in the outer query's row. */
type UserIdRef = string | typeof users.id;

/** "follower follows following", as a condition. */
function followExists(followerId: UserIdRef, followingId: UserIdRef) {
  return exists(
    db
      .select({ one: sql`1` })
      .from(viewerFollows)
      .where(
        and(
          eq(viewerFollows.followerId, followerId),
          eq(viewerFollows.followingId, followingId),
        ),
      ),
  );
}

/** The viewer follows the user in the row; false when signed out. */
function isFollowedBy(viewerId: string | null) {
  if (!viewerId) return falseColumn();
  return boolColumn(followExists(viewerId, users.id));
}

/** The user in the row follows the viewer; false when signed out. */
function followsViewer(viewerId: string | null) {
  if (!viewerId) return falseColumn();
  return boolColumn(followExists(users.id, viewerId));
}

/** The user in the row is the viewer; false when signed out. */
function isViewer(viewerId: string | null) {
  return isViewerColumn(users.id, viewerId);
}

/** Columns of a UserListItem. */
function userListColumns(viewerId: string | null) {
  return {
    name: users.name,
    handle: users.handle,
    bio: users.bio,
    isFollowing: isFollowedBy(viewerId),
    isSelf: isViewer(viewerId),
  };
}

/** Number of followers of the user in the row (follows_following_id_created_at_idx). */
function followerCount() {
  return db.$count(follows, eq(follows.followingId, users.id));
}

/**
 * A user's profile (by normalized handle, see parseHandle) as the viewer
 * (null when signed out) sees it, or null if there's no such user.
 */
export async function getProfile(
  handle: string,
  viewerId: string | null,
): Promise<Profile | null> {
  "use cache";
  cacheTag(USERS_TAG, POSTS_TAG);
  if (viewerId) cacheTag(viewerUsersTag(viewerId));
  cacheLife(LIST_CACHE_LIFE);

  const [row] = await db
    .select({
      name: users.name,
      handle: users.handle,
      bio: users.bio,
      createdAt: users.createdAt,
      posts: db.$count(posts, eq(posts.authorId, users.id)),
      followers: followerCount(),
      following: db.$count(follows, eq(follows.followerId, users.id)),
      isSelf: isViewer(viewerId),
      isFollowing: isFollowedBy(viewerId),
      followsYou: followsViewer(viewerId),
    })
    .from(users)
    .where(eq(users.handle, handle))
    .limit(1);
  if (!row) return null;

  return {
    name: row.name,
    handle: row.handle,
    bio: row.bio,
    joinedAt: row.createdAt.toISOString(),
    counts: {
      posts: row.posts,
      followers: row.followers,
      following: row.following,
    },
    isSelf: row.isSelf,
    isFollowing: row.isFollowing,
    followsYou: row.followsYou,
  };
}

/** The id of the user with this handle (normalized), as a subquery. */
function userIdByHandle(handle: string): SQL {
  const target = alias(users, "target");
  return sql`(${db.select({ id: target.id }).from(target).where(eq(target.handle, handle))})`;
}

/**
 * People who follow the user, most recent first, at most 100. Empty for an
 * unknown handle.
 */
export async function getFollowers(
  handle: string,
  viewerId: string | null,
): Promise<UserListItem[]> {
  "use cache";
  cacheTag(USERS_TAG);
  if (viewerId) cacheTag(viewerUsersTag(viewerId));
  cacheLife(LIST_CACHE_LIFE);

  return db
    .select(userListColumns(viewerId))
    .from(follows)
    .innerJoin(users, eq(users.id, follows.followerId))
    .where(sql`${follows.followingId} = ${userIdByHandle(handle)}`)
    .orderBy(desc(follows.createdAt))
    .limit(USER_LIST_LIMIT);
}

/**
 * People the user follows, most recently followed first, at most 100.
 * Empty for an unknown handle.
 */
export async function getFollowing(
  handle: string,
  viewerId: string | null,
): Promise<UserListItem[]> {
  "use cache";
  cacheTag(USERS_TAG);
  if (viewerId) cacheTag(viewerUsersTag(viewerId));
  cacheLife(LIST_CACHE_LIFE);

  return db
    .select(userListColumns(viewerId))
    .from(follows)
    .innerJoin(users, eq(users.id, follows.followingId))
    .where(sql`${follows.followerId} = ${userIdByHandle(handle)}`)
    .orderBy(desc(follows.createdAt))
    .limit(USER_LIST_LIMIT);
}

/**
 * "Who to follow": users the viewer doesn't follow yet, not themselves,
 * most followed first (ties by handle). Signed out, simply the most
 * followed users. Counts every user's followers, which is fine for a small
 * community; a large one would keep a follower count column or a
 * precomputed list. `excludeHandle` (normalized) leaves one more person
 * out, e.g. the profile being viewed.
 */
export async function getSuggestedUsers(
  viewerId: string | null,
  limit = 3,
  excludeHandle: string | null = null,
): Promise<UserListItem[]> {
  "use cache";
  cacheTag(USERS_TAG);
  if (viewerId) cacheTag(viewerUsersTag(viewerId));
  cacheLife(LIST_CACHE_LIFE);

  const count = Math.min(Math.max(Math.trunc(limit) || 1, 1), SUGGESTIONS_MAX);
  return db
    .select(userListColumns(viewerId))
    .from(users)
    .where(
      and(
        viewerId ? ne(users.id, viewerId) : undefined,
        viewerId ? not(followExists(viewerId, users.id)) : undefined,
        excludeHandle ? ne(users.handle, excludeHandle) : undefined,
      ),
    )
    .orderBy(desc(followerCount()), asc(users.handle))
    .limit(count);
}

/** Most people in one search. */
const SEARCH_USERS_MAX = 20;

/** `text` as a LIKE pattern matching itself literally, then `suffix`. */
function likePattern(text: string, suffix: string) {
  return `${text.replace(/[\\%_]/g, "\\$&")}${suffix}`;
}

/**
 * People whose handle, name or a word of their name starts with `q` (a
 * leading "@" is ignored; case-insensitive for ASCII), as the viewer sees
 * them: an exact handle first, then other handle matches, then the most
 * followed. Scans users with LIKE (escaped, so "%" and "_" are literal),
 * which suits a small community; a large one would index names for search.
 */
export async function searchUsers(
  q: string,
  viewerId: string | null,
  limit = 5,
): Promise<UserListItem[]> {
  "use cache";
  cacheTag(USERS_TAG);
  if (viewerId) cacheTag(viewerUsersTag(viewerId));
  cacheLife(LIST_CACHE_LIFE);

  const text = q.trim().replace(/^@/, "").toLowerCase();
  if (!text) return [];
  const count = Math.min(Math.max(Math.trunc(limit) || 1, 1), SEARCH_USERS_MAX);
  const prefix = likePattern(text, "%");
  const escape = (pattern: SQL) => sql`${pattern} escape '\\'`;
  const handleMatches = escape(like(users.handle, prefix));

  return db
    .select(userListColumns(viewerId))
    .from(users)
    .where(
      or(
        handleMatches,
        escape(like(users.name, prefix)),
        escape(like(users.name, `% ${prefix}`)),
      ),
    )
    .orderBy(
      desc(eq(users.handle, text)),
      desc(handleMatches),
      desc(followerCount()),
      asc(users.handle),
    )
    .limit(count);
}

/** The id of the user with this handle (normalized), or null. Uncached. */
export async function findUserId(handle: string): Promise<string | null> {
  const [row] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.handle, handle))
    .limit(1);
  return row?.id ?? null;
}

/** Makes `followerId` follow (or unfollow) `followingId`. Idempotent. */
export async function setFollow(
  followerId: string,
  followingId: string,
  follow: boolean,
): Promise<void> {
  if (follow) {
    // The primary key (follower, following) makes a repeat a no-op.
    await db
      .insert(follows)
      .values({ followerId, followingId })
      .onConflictDoNothing();
  } else {
    await db
      .delete(follows)
      .where(
        and(
          eq(follows.followerId, followerId),
          eq(follows.followingId, followingId),
        ),
      );
  }
}

/** Saves a validated name and bio (see validateProfile). */
export async function updateUserProfile(
  userId: string,
  { name, bio }: ProfileInput,
): Promise<void> {
  await db.update(users).set({ name, bio }).where(eq(users.id, userId));
}

/**
 * Cache invalidation after the viewer follows or unfollows someone, for
 * Server Actions. The viewer's own profiles, lists, suggestions and
 * Following feed expire now (and the current route re-renders with them);
 * everyone else's copies, such as the other user's follower count, are
 * marked stale and refresh on their next visit.
 */
export function expireAfterFollow(viewerId: string) {
  updateTag(viewerUsersTag(viewerId));
  updateTag(viewerPostsTag(viewerId));
  revalidateTag(USERS_TAG, "max");
}

/**
 * Cache invalidation after a user edits their profile, for Server Actions.
 * Same split as expireAfterFollow. Posts carry their author's name, so a
 * name change also expires the user's post lists now and marks everyone
 * else's as stale.
 */
export function expireAfterProfileEdit(
  userId: string,
  { nameChanged }: { nameChanged: boolean },
) {
  updateTag(viewerUsersTag(userId));
  revalidateTag(USERS_TAG, "max");
  if (nameChanged) {
    updateTag(viewerPostsTag(userId));
    revalidateTag(POSTS_TAG, "max");
  }
}
