import { Suspense } from "react";
import Feed from "@/components/feed/Feed";
import FeedSkeleton from "@/components/feed/FeedSkeleton";
import { getCurrentUser } from "@/server/current-user";
import { getFeedPosts } from "@/server/posts";
import styles from "./page.module.css";

type SearchParams = PageProps<"/">["searchParams"];

// Reads searchParams and the database (request data), so it renders per
// request inside a Suspense boundary; the rest of the page stays in the
// prerendered shell.
async function HomeFeed({ searchParams }: { searchParams: SearchParams }) {
  const { state } = await searchParams;

  // Dev/demo switches: ?state=loading and ?state=empty.
  if (state === "loading") return <FeedSkeleton />;
  if (state === "empty") return <Feed posts={[]} signedIn={false} />;

  const viewer = await getCurrentUser();
  return (
    <Feed
      posts={await getFeedPosts(viewer?.id ?? null)}
      signedIn={viewer !== null}
    />
  );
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
