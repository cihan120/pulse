"use client";

import {
  useEffect,
  useRef,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import EmptyFeed from "@/components/feed/EmptyFeed";
import PostCard, { type Reactions } from "@/components/feed/PostCard";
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

type FeedProps = {
  posts: Post[];
  /** There's a viewer; signed-out reactions go to log-in. */
  signedIn: boolean;
  /** Inside a PageCard, below another row: no frame of its own. */
  bare?: boolean;
  /** Shown when there are no posts (defaults to EmptyFeed). */
  empty?: ReactNode;
  /** Rows after the posts, inside the list's frame (e.g. "Load more"). */
  footer?: ReactNode;
  /** The viewer deleted a post (it leaves the server data on the next
   *  render; a list kept on the client removes it itself). */
  onPostDeleted?: (id: string) => void;
  /** A like, repost or save was stored (see PostCard's onReacted). */
  onPostReacted?: (id: string, change: Partial<Reactions>) => void;
};

/**
 * The server posts, newest first. A post that was just published gets a
 * one-time tint (see new-post-highlight.ts).
 */
export default function Feed({
  posts,
  signedIn,
  bare = false,
  empty = <EmptyFeed />,
  footer,
  onPostDeleted: onDeleted,
  onPostReacted,
}: FeedProps) {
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
  /** Set when the viewer deletes a post: where focus goes once it's gone. */
  const focusAfterDeleteRef = useRef<{
    deletedId: string;
    /** The next post, then the previous one. */
    candidates: string[];
  } | null>(null);

  /** Focus a neighbouring post's timestamp link (the feed itself if it's
   *  now empty), once the deleted post has left the page. Runs after the
   *  commit, when its confirmation dialog has closed and the page is no
   *  longer inert. */
  function focusAfterDelete() {
    const pending = focusAfterDeleteRef.current;
    const section = sectionRef.current;
    if (!pending || !section) return;
    if (section.querySelector(`a[href="/post/${pending.deletedId}"]`)) return;
    focusAfterDeleteRef.current = null;
    const target = pending.candidates
      .map((id) => section.querySelector<HTMLElement>(`a[href="/post/${id}"]`))
      .find(Boolean);
    (target ?? section).focus();
  }

  function onPostDeleted(id: string) {
    const index = posts.findIndex((post) => post.id === id);
    focusAfterDeleteRef.current = {
      deletedId: id,
      candidates: [posts[index + 1]?.id, posts[index - 1]?.id].filter(
        (candidate): candidate is string => candidate !== undefined,
      ),
    };
    onDeleted?.(id);
    // Usually the post is still here (the re-render commits after this);
    // if it has already gone, move focus now.
    focusAfterDelete();
  }

  useEffect(() => {
    focusAfterDelete();
  }, [posts]);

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
    <section
      ref={sectionRef}
      className={bare ? styles.bare : styles.feed}
      aria-label="Posts"
      // Focus target after deleting the last remaining post.
      tabIndex={-1}
    >
      {posts.length === 0 ? (
        empty
      ) : (
        posts.map((post) => (
          <PostCard
            key={post.id}
            post={post}
            eagerImage={post.id === firstImageId}
            isNew={post.id === highlightedId}
            signedIn={signedIn}
            onDeleted={() => onPostDeleted(post.id)}
            onReacted={
              onPostReacted && ((change) => onPostReacted(post.id, change))
            }
          />
        ))
      )}
      {footer}
    </section>
  );
}
