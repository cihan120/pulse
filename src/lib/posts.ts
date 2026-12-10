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
  image?: { src: string; alt: string; width: number; height: number };
  counts: { likes: number; comments: number; reposts: number };
  liked: boolean;
  reposted: boolean;
  saved: boolean;
};
