import { Suspense, type ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft, UserPlus, Users } from "lucide-react";
import EmptyFeed from "@/components/feed/EmptyFeed";
import ColumnLayout from "@/components/layout/ColumnLayout";
import TabNav from "@/components/ui/TabNav";
import LatchedEmptyState from "@/components/users/LatchedEmptyState";
import SuggestionsBox from "@/components/users/SuggestionsBox";
import UserList from "@/components/users/UserList";
import UserListSkeleton from "@/components/users/UserListSkeleton";
import WhoToFollow from "@/components/users/WhoToFollow";
import { getCurrentUser } from "@/server/current-user";
import { getProfilePageData } from "@/server/profile-page";
import {
  getFollowers,
  getFollowing,
  getSuggestedUsers,
  parseHandle,
  USER_LIST_LIMIT,
} from "@/server/users";
import page from "@/components/ui/PageCard.module.css";
import skeleton from "@/components/ui/Skeleton.module.css";
import tabs from "@/components/ui/TabNav.module.css";
import styles from "./ConnectionsPage.module.css";

export type ConnectionsKind = "followers" | "following";

type Params = Promise<{ handle: string }>;

type ConnectionsProps = { params: Params; kind: ConnectionsKind };

const TAB_LABELS: Record<ConnectionsKind, string> = {
  followers: "Followers",
  following: "Following",
};

// Everything below reads params or the session (request data), so it
// renders per request inside the Suspense boundaries. Unknown handles end
// in u/[handle]/not-found.tsx.

/** The name and handle over the list, and the page's (hidden) h1. */
async function ConnectionsTitle({ params, kind }: ConnectionsProps) {
  const { handle } = await params;
  const { profile } = await getProfilePageData(handle);
  return (
    <div className={page.titleBlock}>
      <h1 className="visuallyHidden">
        {kind === "followers"
          ? `People following ${profile.name}`
          : `People ${profile.name} follows`}
      </h1>
      <p className={page.titleMain}>{profile.name}</p>
      <p className={page.titleSub}>@{profile.handle}</p>
    </div>
  );
}

function TitleSkeleton() {
  return (
    <div className={page.titleSkeleton} aria-hidden="true">
      <div className={`${skeleton.bar} ${styles.titleMain}`} />
      <div className={`${skeleton.bar} ${styles.titleSub}`} />
    </div>
  );
}

/** Title bar and tabs. They only need the handle from the URL, so they show
 *  as soon as the request starts; the name streams in. */
async function ConnectionsHead({ params, kind }: ConnectionsProps) {
  const { handle: raw } = await params;
  const handle = parseHandle(raw) ?? raw;
  return (
    <>
      <div className={page.bar}>
        <Link
          href={`/u/${handle}`}
          className={page.back}
          aria-label={`Back to @${handle}'s profile`}
        >
          <ArrowLeft size={20} aria-hidden="true" />
        </Link>
        <Suspense fallback={<TitleSkeleton />}>
          <ConnectionsTitle params={params} kind={kind} />
        </Suspense>
      </div>
      <TabNav
        label="Connections"
        current={`/u/${handle}/${kind}`}
        items={(["followers", "following"] as const).map((tab) => ({
          href: `/u/${handle}/${tab}`,
          label: TAB_LABELS[tab],
        }))}
      />
    </>
  );
}

/** Same footprint as ConnectionsHead, for the moment before params. */
function HeadSkeleton({ kind }: { kind: ConnectionsKind }) {
  return (
    <>
      <div className={page.bar}>
        <span className={page.back} aria-hidden="true">
          <ArrowLeft size={20} />
        </span>
        <TitleSkeleton />
      </div>
      <div aria-hidden="true">
        <ul className={tabs.list}>
          {(["followers", "following"] as const).map((tab) => (
            <li key={tab} className={tabs.item}>
              <span
                className={tabs.link}
                aria-current={tab === kind ? "page" : undefined}
              >
                <span className={tabs.label}>{TAB_LABELS[tab]}</span>
              </span>
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}

function EmptyConnections({
  kind,
  isSelf,
  handle,
  children = null,
}: {
  kind: ConnectionsKind;
  isSelf: boolean;
  handle: string;
  children?: ReactNode;
}) {
  if (kind === "followers") {
    return (
      <EmptyFeed
        icon={Users}
        title="No followers yet"
        text={
          isSelf
            ? "When people follow you, they'll show up here."
            : `When people follow @${handle}, they'll show up here.`
        }
      >
        {null}
      </EmptyFeed>
    );
  }
  return isSelf ? (
    <EmptyFeed
      icon={UserPlus}
      title="You aren't following anyone yet"
      text="Follow people to see their posts in your Following feed."
    >
      {children}
    </EmptyFeed>
  ) : (
    <EmptyFeed
      icon={UserPlus}
      title={`@${handle} isn't following anyone yet`}
      text="People they follow will show up here."
    >
      {null}
    </EmptyFeed>
  );
}

async function Connections({ params, kind }: ConnectionsProps) {
  const { handle } = await params;
  const { profile, viewer } = await getProfilePageData(handle);
  const user = await getCurrentUser();
  const viewerId = user?.id ?? null;
  const signedIn = viewer !== null;
  const users =
    kind === "followers"
      ? await getFollowers(profile.handle, viewerId)
      : await getFollowing(profile.handle, viewerId);

  // The empty state stays for the visit (LatchedEmptyState): following
  // someone from your own empty Following list's suggestions refreshes this
  // data, and the list shouldn't vanish under the pointer or take keyboard
  // focus with it.
  if (users.length === 0) {
    const suggestions =
      kind === "following" && profile.isSelf
        ? await getSuggestedUsers(viewerId, 3)
        : [];
    return (
      <LatchedEmptyState
        hasSuggestions={suggestions.length > 0}
        empty={
          <EmptyConnections kind={kind} isSelf={profile.isSelf} handle={profile.handle}>
            <SuggestionsBox users={suggestions} signedIn={signedIn} />
          </EmptyConnections>
        }
      />
    );
  }

  const atLimit = users.length >= USER_LIST_LIMIT;
  return (
    <LatchedEmptyState empty={null}>
      <UserList
        users={users}
        signedIn={signedIn}
        label={TAB_LABELS[kind]}
        className={atLimit ? undefined : styles.lastInCard}
      />
      {atLimit && (
        <p className={styles.limit}>
          Showing the {USER_LIST_LIMIT} most recent.
        </p>
      )}
    </LatchedEmptyState>
  );
}

/** Your own empty Following list suggests people itself: no sidebar card
 *  repeating them. */
async function listsSuggestions({ params, kind }: ConnectionsProps) {
  if (kind !== "following") return false;
  const { handle } = await params;
  const { profile } = await getProfilePageData(handle);
  return profile.isSelf && profile.counts.following === 0;
}

/** The person whose lists these are isn't suggested beside them. */
async function listOwner(params: Params) {
  const { handle } = await params;
  return parseHandle(handle);
}

/** /u/[handle]/followers and /u/[handle]/following. */
export default function ConnectionsPage({ params, kind }: ConnectionsProps) {
  return (
    <ColumnLayout
      aside={
        <WhoToFollow
          hideWhen={() => listsSuggestions({ params, kind })}
          excludeHandle={() => listOwner(params)}
        />
      }
    >
      <div className={page.card}>
        <Suspense fallback={<HeadSkeleton kind={kind} />}>
          <ConnectionsHead params={params} kind={kind} />
        </Suspense>
        <Suspense fallback={<UserListSkeleton />}>
          <Connections params={params} kind={kind} />
        </Suspense>
      </div>
    </ColumnLayout>
  );
}
