import "server-only";
import { cache } from "react";
import { notFound } from "next/navigation";
import type { Comment } from "@/lib/comments";
import type { Post } from "@/lib/posts";
import type { UserSummary } from "@/lib/users";
import { getComments } from "@/server/comments";
import { getCurrentUser } from "@/server/current-user";
import { isId } from "@/server/ids";
import { getPost } from "@/server/posts";

export type PostPageData = {
  post: Post;
  /** Oldest first, at most 200. */
  comments: Comment[];
  /** The signed-in user (for the comment form), or null when signed out. */
  viewer: UserSummary | null;
};

/**
 * Everything /post/[id] shows, for the current viewer. Calls notFound() when
 * the post doesn't exist. Reads the session, so call it inside <Suspense>
 * (or generateMetadata); deduplicated per request, so the page and its
 * metadata can both call it.
 */
export const getPostPageData = cache(
  async (postId: string): Promise<PostPageData> => {
    if (!isId(postId)) notFound();
    const user = await getCurrentUser();
    const viewerId = user?.id ?? null;
    const [post, comments] = await Promise.all([
      getPost(postId, viewerId),
      getComments(postId, viewerId),
    ]);
    if (!post) notFound();
    return {
      post,
      comments,
      viewer: user && { name: user.name, handle: user.handle },
    };
  },
);
