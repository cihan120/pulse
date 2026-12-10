import { sql } from "drizzle-orm";
import {
  blob,
  check,
  index,
  integer,
  primaryKey,
  sqliteTable,
  text,
} from "drizzle-orm/sqlite-core";

/* ---------- Conventions ----------
   Ids are text (crypto.randomUUID). Timestamps are integer milliseconds
   since the epoch, read and written as Date objects. Deleting a user or a
   post cascades to everything that references it. */

const id = () =>
  text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID());

const createdAt = () =>
  integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date());

const userRef = (name: string) =>
  text(name)
    .notNull()
    .references(() => users.id, { onDelete: "cascade" });

const postRef = () =>
  text("post_id")
    .notNull()
    .references(() => posts.id, { onDelete: "cascade" });

/* ---------- Users and sessions ---------- */

export const users = sqliteTable("users", {
  id: id(),
  name: text("name").notNull(),
  /** Without the leading "@". Stored lowercase, so uniqueness is case-insensitive. */
  handle: text("handle").notNull().unique(),
  bio: text("bio").notNull().default(""),
  /** scrypt hash (see src/server/auth/password.ts). Null means the account
   *  can't log in with a password. */
  passwordHash: text("password_hash"),
  createdAt: createdAt(),
});

/** One row per signed-in browser. The id is the SHA-256 of the cookie
 *  token, so a leaked database can't be used to hijack sessions. */
export const sessions = sqliteTable(
  "sessions",
  {
    id: text("id").primaryKey(),
    userId: userRef("user_id"),
    expiresAt: integer("expires_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => [
    index("sessions_user_id_idx").on(table.userId),
    // Deleting expired sessions.
    index("sessions_expires_at_idx").on(table.expiresAt),
  ],
);

/* ---------- Posts ---------- */

export const posts = sqliteTable(
  "posts",
  {
    id: id(),
    authorId: userRef("author_id"),
    body: text("body").notNull(),
    /** A site path: /images/posts/<id> for uploaded images (bytes in
     *  post_images, served by src/app/images/posts/[id]/route.ts), or a
     *  static file such as /mock/… for the demo content. */
    imageSrc: text("image_src"),
    imageAlt: text("image_alt"),
    imageWidth: integer("image_width"),
    imageHeight: integer("image_height"),
    createdAt: createdAt(),
  },
  (table) => [
    // Home feed: newest first, id as a stable tiebreaker.
    index("posts_created_at_idx").on(table.createdAt, table.id),
    // Profile and following feeds, newest first with the same tiebreaker.
    index("posts_author_id_created_at_id_idx").on(
      table.authorId,
      table.createdAt,
      table.id,
    ),
    // An image has all four fields, or none.
    check(
      "posts_image_complete",
      sql`(${table.imageSrc} is null and ${table.imageAlt} is null and ${table.imageWidth} is null and ${table.imageHeight} is null)
        or (${table.imageSrc} is not null and ${table.imageAlt} is not null and ${table.imageWidth} > 0 and ${table.imageHeight} > 0)`,
    ),
  ],
);

/** Uploaded image bytes, one row per post. Kept out of posts so feed
 *  queries never load them; alt text and dimensions stay on posts. */
export const postImages = sqliteTable("post_images", {
  postId: text("post_id")
    .primaryKey()
    .references(() => posts.id, { onDelete: "cascade" }),
  /** One of ALLOWED_IMAGE_TYPES (src/lib/post-image.ts), never SVG. */
  mime: text("mime").notNull(),
  bytes: blob("bytes", { mode: "buffer" }).notNull(),
});

/** Hashtags used in a post, one row per distinct tag (normalized, see
 *  src/lib/post-tokens.ts), written with the post. created_at is the
 *  post's, copied so a tag page reads newest first straight from the
 *  index. Posts are never edited, so it can't drift. Full-text search
 *  lives in the posts_fts virtual table (migration 0004), kept in sync by
 *  triggers and not modelled here. */
export const postTags = sqliteTable(
  "post_tags",
  {
    postId: postRef(),
    tag: text("tag").notNull(),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => [
    // Covers the cascade from posts and a post's own tags.
    primaryKey({ columns: [table.postId, table.tag] }),
    // A tag's posts, newest first; also scanned for trending tags.
    index("post_tags_tag_created_at_post_id_idx").on(
      table.tag,
      table.createdAt,
      table.postId,
    ),
  ],
);

/* ---------- Reactions ----------
   One row per user and post. The primary key covers lookups by user;
   the post_id index serves the per-post counts. */

export const likes = sqliteTable(
  "likes",
  {
    userId: userRef("user_id"),
    postId: postRef(),
    createdAt: createdAt(),
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.postId] }),
    index("likes_post_id_idx").on(table.postId),
  ],
);

export const reposts = sqliteTable(
  "reposts",
  {
    userId: userRef("user_id"),
    postId: postRef(),
    createdAt: createdAt(),
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.postId] }),
    index("reposts_post_id_idx").on(table.postId),
    // A user's reposts, newest first (profile timeline).
    index("reposts_user_id_created_at_idx").on(table.userId, table.createdAt),
  ],
);

export const bookmarks = sqliteTable(
  "bookmarks",
  {
    userId: userRef("user_id"),
    postId: postRef(),
    createdAt: createdAt(),
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.postId] }),
    index("bookmarks_post_id_idx").on(table.postId),
    // A user's saved posts, most recently saved first (post id breaks ties).
    index("bookmarks_user_id_created_at_post_id_idx").on(
      table.userId,
      table.createdAt,
      table.postId,
    ),
  ],
);

/* ---------- Comments ---------- */

export const comments = sqliteTable(
  "comments",
  {
    id: id(),
    postId: postRef(),
    authorId: userRef("author_id"),
    body: text("body").notNull(),
    createdAt: createdAt(),
  },
  (table) => [
    // A post's comments in order, and its comment count.
    index("comments_post_id_created_at_idx").on(table.postId, table.createdAt),
    index("comments_author_id_idx").on(table.authorId),
  ],
);

/* ---------- Follows ---------- */

export const follows = sqliteTable(
  "follows",
  {
    followerId: userRef("follower_id"),
    followingId: userRef("following_id"),
    createdAt: createdAt(),
  },
  (table) => [
    // Covers "who does X follow".
    primaryKey({ columns: [table.followerId, table.followingId] }),
    // "Who follows X": follower counts, and the followers list newest first
    // (a popular account's list is long, so it's read in index order rather
    // than sorted). "Who X follows" is short enough to sort.
    index("follows_following_id_created_at_idx").on(
      table.followingId,
      table.createdAt,
    ),
    check("follows_not_self", sql`${table.followerId} <> ${table.followingId}`),
  ],
);
