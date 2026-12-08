"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import EmptyFeed from "@/components/feed/EmptyFeed";
import PostCard from "@/components/feed/PostCard";
import {
  clearHighlightedPost,
  getHighlightedPostId,
  getLocalPosts,
  getServerHighlightedPostId,
  getServerLocalPosts,
  subscribeLocalPosts,
} from "@/lib/local-posts";
import type { Post } from "@/lib/posts";
import styles from "./Feed.module.css";

/** Matches the data-new tint in PostCard.module.css (200ms delay + 1200ms fade). */
const HIGHLIGHT_MS = 1400;

/**
 * Server posts, with posts created in this browser (localStorage) prepended.
 * The server snapshot of the local posts is empty, so hydration matches the
 * server HTML; local posts appear in the render right after it. The empty
 * state shows only when there are no posts at all.
 */
export default function Feed({ posts }: { posts: Post[] }) {
  const sectionRef = useRef<HTMLElement>(null);
  const localPosts = useSyncExternalStore(
    subscribeLocalPosts,
    getLocalPosts,
    getServerLocalPosts,
  );
  const highlightedId = useSyncExternalStore(
    subscribeLocalPosts,
    getHighlightedPostId,
    getServerHighlightedPostId,
  );
  const allPosts = localPosts.length > 0 ? [...localPosts, ...posts] : posts;
  // Server posts only, so the eager (LCP) image doesn't change after hydration.
  const firstImageId = posts.find((post) => post.image)?.id;

  // A post was just published: bring it into view if it's off-screen, then
  // clear the one-time highlight once its tint has faded.
  useEffect(() => {
    if (!highlightedId) return;
    const card = sectionRef.current?.querySelector("[data-new]");
    if (card) {
      const { top } = card.getBoundingClientRect();
      if (top < 0 || top > window.innerHeight) {
        const reduceMotion = window.matchMedia(
          "(prefers-reduced-motion: reduce)",
        ).matches;
        window.scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" });
      }
    }
    const timer = setTimeout(clearHighlightedPost, HIGHLIGHT_MS);
    return () => clearTimeout(timer);
  }, [highlightedId]);

  return (
    <section ref={sectionRef} className={styles.feed} aria-label="Posts">
      {allPosts.length === 0 ? (
        <EmptyFeed />
      ) : (
        allPosts.map((post) => (
          <PostCard
            key={post.id}
            post={post}
            eagerImage={post.id === firstImageId}
            isNew={post.id === highlightedId}
          />
        ))
      )}
    </section>
  );
}
