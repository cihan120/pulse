/* ---------- Rebuild the hashtag index ----------
   `npm run db:reindex-tags` (after `npm run db:migrate`). Recomputes
   post_tags from the text of every post, in one transaction. Needed once
   for a database that had posts before post_tags existed (migration 0004),
   and after changing the hashtag rules in src/lib/post-tokens.ts. Safe to
   re-run. The search index needs no such step: migration 0005 fills it. */

import { loadEnvConfig } from "@next/env";
import { createDb } from "@/db/client";
import { postTagRows } from "@/db/post-tags";
import { posts, postTags } from "@/db/schema";

loadEnvConfig(process.cwd());

/** Rows per insert statement, well under SQLite's bound-parameter limit. */
const CHUNK = 500;

async function reindex() {
  const db = createDb();
  const rows = (
    await db
      .select({ id: posts.id, body: posts.body, createdAt: posts.createdAt })
      .from(posts)
  ).flatMap(postTagRows);

  const inserts = [];
  for (let start = 0; start < rows.length; start += CHUNK) {
    inserts.push(db.insert(postTags).values(rows.slice(start, start + CHUNK)));
  }
  await db.batch([db.delete(postTags), ...inserts]);

  console.log(`Indexed ${rows.length} hashtags.`);
  db.$client.close();
}

reindex().catch((error: unknown) => {
  console.error("Reindexing failed:", error);
  process.exitCode = 1;
});
