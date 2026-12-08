import { Suspense } from "react";
import Feed from "@/components/feed/Feed";
import FeedSkeleton from "@/components/feed/FeedSkeleton";
import { getFeedPosts } from "@/lib/posts";
import styles from "./page.module.css";

type SearchParams = PageProps<"/">["searchParams"];

// Reads searchParams (request data), so it renders per request inside a
// Suspense boundary; the rest of the page stays in the prerendered shell.
async function HomeFeed({ searchParams }: { searchParams: SearchParams }) {
  const { state } = await searchParams;

  // Dev/demo switches: ?state=loading and ?state=empty.
  if (state === "loading") return <FeedSkeleton />;
  return <Feed posts={state === "empty" ? [] : getFeedPosts()} />;
}

export default function Home({ searchParams }: PageProps<"/">) {
  // The header is rendered by the root layout.
  return (
    <main className={styles.main}>
      <h1 className="visuallyHidden">Home</h1>
      <Suspense fallback={<FeedSkeleton />}>
        <HomeFeed searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
