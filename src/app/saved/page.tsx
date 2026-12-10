import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Bookmark } from "lucide-react";
import EmptyFeed from "@/components/feed/EmptyFeed";
import FeedSkeleton from "@/components/feed/FeedSkeleton";
import PagedFeed from "@/components/feed/PagedFeed";
import ColumnLayout from "@/components/layout/ColumnLayout";
import Sidebar from "@/components/layout/Sidebar";
import { requireCurrentUser } from "@/server/current-user";
import { getSavedPosts } from "@/server/posts";
import page from "@/components/ui/PageCard.module.css";
import styles from "./page.module.css";

export const metadata: Metadata = {
  title: "Saved · Pulse",
};

const SAVED = { kind: "saved" } as const;

// Reads the session (request data), so it renders per request inside the
// Suspense boundary; signed out, it redirects to log in. Newest save first.
// A post unsaved here stays (shown unsaved, so it can be saved again)
// until the next visit (keepForVisit).
async function SavedPosts() {
  const user = await requireCurrentUser("/saved");
  const page = await getSavedPosts(user.id, null);
  return (
    <PagedFeed
      bare
      source={SAVED}
      page={page}
      signedIn
      keepForVisit
      empty={
        <EmptyFeed
          icon={Bookmark}
          title="Save posts to read them later"
          text="Use the bookmark on any post to keep it here. Only you can see what you've saved."
        >
          <Link href="/" className={styles.explore}>
            Explore For you
          </Link>
        </EmptyFeed>
      }
    />
  );
}

export default function SavedPage() {
  return (
    <ColumnLayout aside={<Sidebar />}>
      <div className={page.card}>
        <div className={page.bar}>
          <Link href="/" className={page.back} aria-label="Back to feed">
            <ArrowLeft size={20} aria-hidden="true" />
          </Link>
          <h1 className={page.title}>Saved</h1>
        </div>
        <Suspense fallback={<FeedSkeleton bare />}>
          <SavedPosts />
        </Suspense>
      </div>
    </ColumnLayout>
  );
}
