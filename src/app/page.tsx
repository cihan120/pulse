import { cache, Suspense } from "react";
import Link from "next/link";
import { Inbox, UserPlus } from "lucide-react";
import EmptyFeed from "@/components/feed/EmptyFeed";
import Feed from "@/components/feed/Feed";
import FeedSkeleton from "@/components/feed/FeedSkeleton";
import PagedFeed from "@/components/feed/PagedFeed";
import ColumnLayout from "@/components/layout/ColumnLayout";
import Sidebar from "@/components/layout/Sidebar";
import TabNav from "@/components/ui/TabNav";
import LatchedEmptyState from "@/components/users/LatchedEmptyState";
import SuggestionsBox from "@/components/users/SuggestionsBox";
import { getCurrentUser, type CurrentUser } from "@/server/current-user";
import { getFeedPosts, getFollowingFeed } from "@/server/posts";
import { getProfile, getSuggestedUsers } from "@/server/users";
import page from "@/components/ui/PageCard.module.css";
import styles from "./page.module.css";

type SearchParams = PageProps<"/">["searchParams"];

/* ---------- Feeds ----------
   Signed in, the home page has two feeds as links: "For you" (/) and
   "Following" (/?feed=following). Signed out there's only the main feed,
   and ?feed is ignored. */

type FeedKind = "forYou" | "following";

const FOLLOWING_HREF = "/?feed=following";

const FEED_TABS = [
  { href: "/", label: "For you" },
  { href: FOLLOWING_HREF, label: "Following" },
];

function feedKind(value: string | string[] | undefined): FeedKind {
  return value === "following" ? "following" : "forYou";
}

/** The viewer's Following feed, and whether they follow anyone (which
 *  empty state to show). Shared by the feed and the sidebar; deduplicated
 *  per request. */
const getFollowingView = cache(async (viewer: CurrentUser) => {
  const [page, profile] = await Promise.all([
    getFollowingFeed(viewer.id, null),
    getProfile(viewer.handle, viewer.id),
  ]);
  return { page, followsAnyone: (profile?.counts.following ?? 0) > 0 };
});

/** The Following feed's empty state lists suggestions itself, so the
 *  sidebar's "Who to follow" would repeat them. */
async function showsSuggestionsInFeed(searchParams: SearchParams) {
  const { feed, state } = await searchParams;
  if (state || feedKind(feed) !== "following") return false;
  const viewer = await getCurrentUser();
  if (!viewer) return false;
  const { page, followsAnyone } = await getFollowingView(viewer);
  return page.posts.length === 0 && !followsAnyone;
}

const FOR_YOU = { kind: "forYou" } as const;
const FOLLOWING = { kind: "following" } as const;

async function ForYouFeed({ viewer }: { viewer: CurrentUser }) {
  const page = await getFeedPosts(viewer.id, null);
  return <PagedFeed bare source={FOR_YOU} page={page} signedIn />;
}

/** The empty states stay for the visit (LatchedEmptyState): following
 *  someone from the suggestions refreshes this data, and the list shouldn't
 *  vanish under the pointer or take keyboard focus with it. */
async function FollowingFeed({ viewer }: { viewer: CurrentUser }) {
  const { page, followsAnyone } = await getFollowingView(viewer);
  const { posts } = page;
  if (posts.length > 0) {
    return (
      <LatchedEmptyState empty={null}>
        <PagedFeed bare source={FOLLOWING} page={page} signedIn />
      </LatchedEmptyState>
    );
  }

  const explore = (
    <Link href="/" className={styles.explore}>
      Explore For you
    </Link>
  );
  if (followsAnyone) {
    return (
      <LatchedEmptyState
        empty={
          <Feed
            bare
            posts={posts}
            signedIn
            empty={
              <EmptyFeed
                icon={Inbox}
                title="Nothing new from people you follow"
                text="When they post, it'll show up here."
              >
                {explore}
              </EmptyFeed>
            }
          />
        }
      />
    );
  }

  const suggestions = await getSuggestedUsers(viewer.id, 3);
  return (
    <LatchedEmptyState
      hasSuggestions={suggestions.length > 0}
      empty={
        <Feed
          bare
          posts={posts}
          signedIn
          empty={
            <EmptyFeed
              icon={UserPlus}
              title="Follow people to see their posts"
              text="Posts from people you follow show up here, along with your own."
            >
              <SuggestionsBox users={suggestions} signedIn />
              {explore}
            </EmptyFeed>
          }
        />
      }
    />
  );
}

// Reads searchParams, the session and the database (request data), so it
// renders per request inside a Suspense boundary; the rest of the page
// stays in the prerendered shell.
async function HomeFeed({ searchParams }: { searchParams: SearchParams }) {
  const { state, feed } = await searchParams;

  // Dev/demo switches: ?state=loading and ?state=empty.
  if (state === "loading") return <FeedSkeleton />;
  if (state === "empty") return <Feed posts={[]} signedIn={false} />;

  const viewer = await getCurrentUser();
  if (!viewer) {
    const page = await getFeedPosts(null, null);
    return <PagedFeed source={FOR_YOU} page={page} signedIn={false} />;
  }

  const kind = feedKind(feed);
  return (
    <div className={page.card}>
      <TabNav
        label="Feeds"
        items={FEED_TABS}
        current={kind === "following" ? FOLLOWING_HREF : "/"}
        atTop
      />
      {/* Keyed on the feed, so switching tabs shows the skeleton below the
          tabs instead of holding the old feed. */}
      <Suspense key={kind} fallback={<FeedSkeleton bare />}>
        {kind === "following" ? (
          <FollowingFeed viewer={viewer} />
        ) : (
          <ForYouFeed viewer={viewer} />
        )}
      </Suspense>
    </div>
  );
}

export default function Home({ searchParams }: PageProps<"/">) {
  // The header is rendered by the root layout.
  return (
    <ColumnLayout
      aside={<Sidebar hideWhen={() => showsSuggestionsInFeed(searchParams)} />}
    >
      <h1 className="visuallyHidden">Home</h1>
      <Suspense fallback={<FeedSkeleton />}>
        <HomeFeed searchParams={searchParams} />
      </Suspense>
    </ColumnLayout>
  );
}
