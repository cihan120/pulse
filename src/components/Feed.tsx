import EmptyFeed from "@/components/EmptyFeed";
import PostCard from "@/components/PostCard";
import PostSkeleton from "@/components/PostSkeleton";
import type { Post } from "@/lib/mock-posts";
import styles from "./Feed.module.css";

export default function Feed({ posts }: { posts: Post[] }) {
  const firstImageId = posts.find((post) => post.image)?.id;

  return (
    <section className={styles.feed} aria-label="Posts">
      {posts.length === 0 ? (
        <EmptyFeed />
      ) : (
        posts.map((post) => (
          <PostCard
            key={post.id}
            post={post}
            eagerImage={post.id === firstImageId}
          />
        ))
      )}
    </section>
  );
}

export function FeedSkeleton() {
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
