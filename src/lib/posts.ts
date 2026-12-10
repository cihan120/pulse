/** A post as the UI renders it, for one viewer. Loaded by `@/server/posts`. */
export type Post = {
  id: string;
  author: {
    name: string;
    /** Without the leading "@". */
    handle: string;
  };
  /** ISO 8601 timestamp. */
  createdAt: string;
  body: string;
  /** `src` is a site path: /images/posts/<id> for uploaded images, or a
   *  static file (e.g. /mock/….svg) for the demo content. */
  image?: { src: string; alt: string; width: number; height: number };
  counts: { likes: number; comments: number; reposts: number };
  liked: boolean;
  reposted: boolean;
  saved: boolean;
  /** The viewer wrote this post (and may delete it). False when signed out. */
  isOwn: boolean;
};

/** One page of a post list. `nextCursor` loads the page after it (see
 *  `fetchPostsPage` in `@/lib/load-more`); null on the last page. */
export type PostsPage = { posts: Post[]; nextCursor: string | null };

/** Posts per page in every paged list. */
export const POSTS_PAGE_SIZE = 20;

/**
 * Which list a page of posts belongs to. Handles and tags are as in their
 * URLs (case-insensitive; a leading "@" or "#" is fine). "following" and
 * "saved" need a signed-in viewer.
 */
export type FeedSource =
  | { kind: "forYou" }
  | { kind: "following" }
  | { kind: "user"; handle: string }
  | { kind: "tag"; tag: string }
  | { kind: "saved" }
  | { kind: "search"; q: string };
