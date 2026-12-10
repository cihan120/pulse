import type { postTags } from "@/db/schema";
import { extractHashtags } from "@/lib/post-tokens";

/** The post_tags rows for a post: one per distinct hashtag in its text.
 *  Used when a post is created, by the seed and by db:reindex-tags. */
export function postTagRows(post: {
  id: string;
  body: string;
  createdAt: Date;
}): (typeof postTags.$inferInsert)[] {
  return extractHashtags(post.body).map((tag) => ({
    postId: post.id,
    tag,
    createdAt: post.createdAt,
  }));
}
