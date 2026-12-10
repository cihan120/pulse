/* ---------- Database seed ----------
   `npm run db:seed` (after `npm run db:migrate`). Replaces all data with
   the demo content in seed-data.ts, so it can be re-run at any time. Runs
   as a plain Node script (tsx), outside Next.js. */

import { loadEnvConfig } from "@next/env";
import { createDb } from "@/db/client";
import { postTagRows } from "@/db/post-tags";
import {
  bookmarks,
  comments,
  follows,
  likes,
  postImages,
  posts,
  postTags,
  reposts,
  sessions,
  users,
} from "@/db/schema";
import {
  SEED_PASSWORD,
  seedFollows,
  seedPosts,
  seedUsers,
  type SeedPost,
} from "@/db/seed-data";
import { MINUTE } from "@/lib/time";
import { hashPassword } from "@/server/auth/password";

loadEnvConfig(process.cwd());

const now = Date.now();

function postDate(age: SeedPost["age"]) {
  return new Date(typeof age === "number" ? now - age : age.date);
}

/** Reactions trickle in a few minutes apart after the post, never in the future. */
function reactionDate(postedAt: Date, index: number) {
  return new Date(Math.min(postedAt.getTime() + (index + 1) * 5 * MINUTE, now));
}

async function seed() {
  const db = createDb();

  const userIds = new Map(seedUsers.map((user) => [user.handle, crypto.randomUUID()]));
  function userId(handle: string) {
    const id = userIds.get(handle);
    if (!id) throw new Error(`Seed data references unknown user @${handle}`);
    return id;
  }

  // Same password for everyone, but each hash has its own salt. Hashed in
  // parallel: scrypt runs on the libuv thread pool.
  const passwordHashes = await Promise.all(
    seedUsers.map(() => hashPassword(SEED_PASSWORD)),
  );

  const userRows = seedUsers.map((user, index) => ({
    id: userId(user.handle),
    name: user.name,
    handle: user.handle,
    bio: user.bio,
    passwordHash: passwordHashes[index],
    // Accounts "joined" a day apart, oldest first.
    createdAt: new Date(now - (60 - index) * 24 * 60 * MINUTE),
  }));

  const postRows: (typeof posts.$inferInsert)[] = [];
  const tagRows: (typeof postTags.$inferInsert)[] = [];
  const likeRows: (typeof likes.$inferInsert)[] = [];
  const repostRows: (typeof reposts.$inferInsert)[] = [];
  const bookmarkRows: (typeof bookmarks.$inferInsert)[] = [];
  const commentRows: (typeof comments.$inferInsert)[] = [];

  for (const post of seedPosts) {
    const id = crypto.randomUUID();
    const createdAt = postDate(post.age);
    postRows.push({
      id,
      authorId: userId(post.author),
      body: post.body,
      imageSrc: post.image?.src,
      imageAlt: post.image?.alt,
      imageWidth: post.image?.width,
      imageHeight: post.image?.height,
      createdAt,
    });
    tagRows.push(...postTagRows({ id, body: post.body, createdAt }));

    const reactions = (handles: string[] = []) =>
      handles.map((handle, index) => ({
        userId: userId(handle),
        postId: id,
        createdAt: reactionDate(createdAt, index),
      }));
    likeRows.push(...reactions(post.likedBy));
    repostRows.push(...reactions(post.repostedBy));
    bookmarkRows.push(...reactions(post.savedBy));

    for (const comment of post.comments ?? []) {
      commentRows.push({
        postId: id,
        authorId: userId(comment.by),
        body: comment.body,
        createdAt: new Date(Math.min(createdAt.getTime() + comment.after, now)),
      });
    }
  }

  const followRows = seedFollows.map(([follower, following], index) => ({
    followerId: userId(follower),
    followingId: userId(following),
    createdAt: new Date(now - (index + 1) * 60 * MINUTE),
  }));

  // One batch is one transaction: the reset and the inserts land together.
  // Deleting users cascades to everything else; the explicit deletes keep
  // the reset independent of the foreign key setting. The search index
  // (posts_fts) follows posts through its triggers.
  await db.batch([
    db.delete(follows),
    db.delete(comments),
    db.delete(bookmarks),
    db.delete(reposts),
    db.delete(likes),
    db.delete(postTags),
    db.delete(postImages),
    db.delete(posts),
    db.delete(sessions),
    db.delete(users),
    db.insert(users).values(userRows),
    db.insert(posts).values(postRows),
    db.insert(postTags).values(tagRows),
    db.insert(likes).values(likeRows),
    db.insert(reposts).values(repostRows),
    db.insert(bookmarks).values(bookmarkRows),
    db.insert(comments).values(commentRows),
    db.insert(follows).values(followRows),
  ]);

  console.log(
    `Seeded ${userRows.length} users, ${postRows.length} posts, ${tagRows.length} post tags, ` +
      `${likeRows.length} likes, ` +
      `${repostRows.length} reposts, ${bookmarkRows.length} bookmarks, ` +
      `${commentRows.length} comments and ${followRows.length} follows.`,
  );
  db.$client.close();
}

seed().catch((error: unknown) => {
  console.error("Seeding failed:", error);
  process.exitCode = 1;
});
