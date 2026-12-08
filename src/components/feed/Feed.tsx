import EmptyFeed from "@/components/feed/EmptyFeed";
import PostCard from "@/components/feed/PostCard";
import type { Post } from "@/lib/posts";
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
