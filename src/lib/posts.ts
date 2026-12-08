import { mockPosts } from "@/lib/mock-posts";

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

/** Posts for the home feed. Mock data until there's a backend. */
export function getFeedPosts(): Post[] {
  return mockPosts;
}
