import PostSkeleton from "@/components/feed/PostSkeleton";
import styles from "./Feed.module.css";

/** Loading state for Feed: same container, placeholder posts. `bare` as
 *  in Feed. */
export default function FeedSkeleton({ bare = false }: { bare?: boolean }) {
  return (
    <section
      className={bare ? styles.bare : styles.feed}
      aria-label="Posts"
      aria-busy="true"
    >
      <PostSkeleton />
      <PostSkeleton />
      <PostSkeleton />
      <p role="status" className="visuallyHidden">
        Loading posts…
      </p>
    </section>
  );
}
