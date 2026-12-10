"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import EmptyFeed from "@/components/feed/EmptyFeed";
import PostCard from "@/components/feed/PostCard";
import {
  clearHighlightedPost,
  getHighlightedPostId,
  getServerHighlightedPostId,
  subscribeHighlightedPost,
} from "@/lib/new-post-highlight";
import type { Post } from "@/lib/posts";
import styles from "./Feed.module.css";

/** Matches the data-new tint in PostCard.module.css (200ms delay + 1200ms fade). */
const HIGHLIGHT_MS = 1400;
/** How long a highlight waits for its post to arrive from the server. */
const HIGHLIGHT_WAIT_MS = 5000;

/**
 * The server posts, newest first. A post that was just published gets a
 * one-time tint (see new-post-highlight.ts).
 */
export default function Feed({ posts }: { posts: Post[] }) {
  const sectionRef = useRef<HTMLElement>(null);
  const highlightedId = useSyncExternalStore(
    subscribeHighlightedPost,
    getHighlightedPostId,
    getServerHighlightedPostId,
  );
  // The highlight can be set a moment before the refreshed feed arrives.
  const highlightShown =
    highlightedId !== null && posts.some((post) => post.id === highlightedId);
  const firstImageId = posts.find((post) => post.image)?.id;

  // A post was just published: once it's in the feed, bring it into view if
  // it's off-screen, then clear the one-time highlight after its tint has
  // faded. If it never shows up (e.g. ?state=empty), give up after a while.
  useEffect(() => {
    if (!highlightedId) return;
    if (!highlightShown) {
      const timer = setTimeout(clearHighlightedPost, HIGHLIGHT_WAIT_MS);
      return () => clearTimeout(timer);
    }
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
  }, [highlightedId, highlightShown]);

  return (
    <section ref={sectionRef} className={styles.feed} aria-label="Posts">
      {posts.length === 0 ? (
        <EmptyFeed />
      ) : (
        posts.map((post) => (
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
