import PostSkeleton from "@/components/feed/PostSkeleton";
import styles from "./Feed.module.css";

/** Loading state for Feed: same container, placeholder posts. */
export default function FeedSkeleton() {
  return (
    <section className={styles.feed} aria-label="Posts" aria-busy="true">
      <PostSkeleton />
      <PostSkeleton />
      <PostSkeleton />
      <p role="status" className="visuallyHidden">
        Loading posts…
      </p>
    </section>
  );
}
