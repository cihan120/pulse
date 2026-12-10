import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Hash, Hourglass, Search, SearchX } from "lucide-react";
import EmptyFeed from "@/components/feed/EmptyFeed";
import FeedSkeleton from "@/components/feed/FeedSkeleton";
import PagedFeed from "@/components/feed/PagedFeed";
import ColumnLayout from "@/components/layout/ColumnLayout";
import Sidebar from "@/components/layout/Sidebar";
import UserList from "@/components/users/UserList";
import { hashtagPath } from "@/lib/post-tokens";
import {
  parseSearchQuery,
  SEARCH_QUERY_MAX_LENGTH,
  type SearchQuery,
} from "@/lib/search";
import { getCurrentUser } from "@/server/current-user";
import { POSTS_PAGE_LIMIT } from "@/server/feed-source";
import { clientIp, rateLimit } from "@/server/rate-limit";
import { getSearchResults } from "@/server/search";
import page from "@/components/ui/PageCard.module.css";
import styles from "./page.module.css";

type SearchParams = PageProps<"/search">["searchParams"];

/** The query in the URL, trimmed ("" when missing or repeated). */
async function queryFrom(searchParams: SearchParams): Promise<string> {
  const { q } = await searchParams;
  return typeof q === "string" ? q.trim() : "";
}

export async function generateMetadata({
  searchParams,
}: PageProps<"/search">): Promise<Metadata> {
  const q = await queryFrom(searchParams);
  return {
    title: parseSearchQuery(q) ? `${q} · Search · Pulse` : "Search · Pulse",
    // Result pages are endless and change constantly.
    robots: { index: false },
  };
}

/** What the "nothing found" state says, by kind of search. */
function noResultsText(query: SearchQuery): string {
  switch (query.kind) {
    case "tag":
      return "No posts use this tag yet.";
    case "user":
      return "No one's handle or name starts with that, and no posts mention it.";
    case "text":
      return "Try different or fewer words, or check the spelling.";
  }
}

// The components below read searchParams and the session (request data), so
// they render per request inside Suspense boundaries.

/** Title bar: the query, or "Search" when there's nothing to search for. */
async function SearchTitle({ searchParams }: { searchParams: SearchParams }) {
  const q = await queryFrom(searchParams);
  if (!parseSearchQuery(q)) return <h1 className={page.title}>Search</h1>;
  return (
    <>
      <h1 className="visuallyHidden">Search results for {q}</h1>
      <div className={page.titleBlock} aria-hidden="true">
        <p className={page.titleMain}>{q}</p>
        <p className={page.titleSub}>Search results</p>
      </div>
    </>
  );
}

async function SearchResultsView({ q }: { q: string }) {
  const viewer = await getCurrentUser();
  // Searches are limited like the pages after them (GET /api/posts), so
  // the page can't be used to get around that limit.
  if (parseSearchQuery(q)) {
    const key = `search:${viewer?.id ?? (await clientIp())}`;
    if (!rateLimit(key, POSTS_PAGE_LIMIT).ok) {
      return (
        <EmptyFeed
          icon={Hourglass}
          title="Slow down a little"
          text="You're searching too fast. Wait a moment and try again."
        >
          {null}
        </EmptyFeed>
      );
    }
  }
  const results = await getSearchResults(q, viewer?.id ?? null);

  if (!results) {
    const tooLong = q.length > SEARCH_QUERY_MAX_LENGTH;
    return (
      <EmptyFeed
        icon={Search}
        title={tooLong ? "That search is too long" : "Search Pulse"}
        text={
          tooLong
            ? `Searches can be up to ${SEARCH_QUERY_MAX_LENGTH} characters. Try fewer words.`
            : "Find posts by their words, people by name or @handle, and tags with #."
        }
      >
        {null}
      </EmptyFeed>
    );
  }

  const { query, users, posts } = results;
  const signedIn = viewer !== null;
  const tagLink = query.kind === "tag" && (
    <Link href={hashtagPath(query.tag)} className={styles.tagLink}>
      <span className={styles.tagIcon} aria-hidden="true">
        <Hash size={18} />
      </span>
      <span className={styles.tagText}>See all posts with #{query.tag}</span>
      <ArrowRight className={styles.tagArrow} size={18} aria-hidden="true" />
    </Link>
  );

  if (users.length === 0 && posts.posts.length === 0) {
    return (
      <>
        {tagLink}
        <EmptyFeed
          icon={SearchX}
          title={`No results for “${q}”`}
          text={noResultsText(query)}
        >
          {null}
        </EmptyFeed>
      </>
    );
  }

  return (
    <>
      {tagLink}
      {users.length > 0 && (
        <div>
          <h2 className={styles.heading}>People</h2>
          <UserList users={users} signedIn={signedIn} label="People" />
        </div>
      )}
      <div>
        {/* Headings only tell two lists apart. */}
        {users.length > 0 && <h2 className={styles.heading}>Posts</h2>}
        <PagedFeed
          bare
          source={{ kind: "search", q }}
          page={posts}
          signedIn={signedIn}
          empty={<p className={styles.note}>No posts match “{q}”.</p>}
        />
      </div>
    </>
  );
}

/** Starts over (skeleton first) for each new query. */
async function SearchBody({ searchParams }: { searchParams: SearchParams }) {
  const q = await queryFrom(searchParams);
  return (
    <Suspense key={q} fallback={<FeedSkeleton bare />}>
      <SearchResultsView q={q} />
    </Suspense>
  );
}

export default function SearchPage({ searchParams }: PageProps<"/search">) {
  return (
    <ColumnLayout aside={<Sidebar />}>
      <div className={page.card}>
        <div className={page.bar}>
          <Link href="/" className={page.back} aria-label="Back to feed">
            <ArrowLeft size={20} aria-hidden="true" />
          </Link>
          <Suspense fallback={<h1 className={page.title}>Search</h1>}>
            <SearchTitle searchParams={searchParams} />
          </Suspense>
        </div>
        <Suspense fallback={<FeedSkeleton bare />}>
          <SearchBody searchParams={searchParams} />
        </Suspense>
      </div>
    </ColumnLayout>
  );
}
