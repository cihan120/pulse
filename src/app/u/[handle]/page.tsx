import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, MessageCircle, PenLine } from "lucide-react";
import EmptyFeed from "@/components/feed/EmptyFeed";
import PagedFeed from "@/components/feed/PagedFeed";
import FeedSkeleton from "@/components/feed/FeedSkeleton";
import ColumnLayout from "@/components/layout/ColumnLayout";
import Sidebar from "@/components/layout/Sidebar";
import ProfileHeader from "@/components/profile/ProfileHeader";
import ProfileSkeleton, {
  ProfileTitleSkeleton,
} from "@/components/profile/ProfileSkeleton";
import { countLabel } from "@/lib/format";
import { getCurrentUser } from "@/server/current-user";
import { getUserPosts } from "@/server/posts";
import { getProfilePageData } from "@/server/profile-page";
import { parseHandle } from "@/server/users";
import page from "@/components/ui/PageCard.module.css";

type Params = PageProps<"/u/[handle]">["params"];

export async function generateMetadata({
  params,
}: PageProps<"/u/[handle]">): Promise<Metadata> {
  const { handle } = await params;
  const { profile } = await getProfilePageData(handle);
  return {
    title: `${profile.name} (@${profile.handle}) on Pulse`,
    description: profile.bio || undefined,
    alternates: { canonical: `/u/${profile.handle}` },
  };
}

// The components below read params and the session (request data), so
// they render per request inside Suspense boundaries. Unknown handles end
// in not-found.tsx.

/** Title bar text: the name (the h1 repeats it) over the post count. */
async function ProfileTitle({ params }: { params: Params }) {
  const { handle } = await params;
  const { profile } = await getProfilePageData(handle);
  return (
    <div className={page.titleBlock}>
      <p className={page.titleMain} aria-hidden="true">
        {profile.name}
      </p>
      <p className={page.titleSub}>{countLabel(profile.counts.posts, "post")}</p>
    </div>
  );
}

async function ProfileDetails({ params }: { params: Params }) {
  const { handle } = await params;
  const { profile, viewer } = await getProfilePageData(handle);
  return <ProfileHeader profile={profile} signedIn={viewer !== null} />;
}

async function ProfilePosts({ params }: { params: Params }) {
  const { handle } = await params;
  const { profile, viewer } = await getProfilePageData(handle);
  const user = await getCurrentUser();
  const page = await getUserPosts(profile.handle, user?.id ?? null, null);

  const empty = profile.isSelf ? (
    <EmptyFeed
      icon={PenLine}
      title="You haven't posted yet"
      text="Your posts will show up here. Share what's on your mind."
    />
  ) : (
    <EmptyFeed
      icon={MessageCircle}
      title={`@${profile.handle} hasn't posted yet`}
      text="When they do, their posts will show up here."
    >
      {null}
    </EmptyFeed>
  );

  return (
    <PagedFeed
      bare
      source={{ kind: "user", handle: profile.handle }}
      page={page}
      signedIn={viewer !== null}
      empty={empty}
    />
  );
}

export default function ProfilePage({ params }: PageProps<"/u/[handle]">) {
  // The header is rendered by the root layout; the back link is static, so
  // it's part of the prerendered shell.
  return (
    <ColumnLayout
      aside={
        // The person on this profile isn't suggested beside it.
        <Sidebar excludeHandle={() => params.then(({ handle }) => parseHandle(handle))} />
      }
    >
      <div className={page.card}>
        <div className={page.bar}>
          <Link href="/" className={page.back} aria-label="Back to feed">
            <ArrowLeft size={20} aria-hidden="true" />
          </Link>
          <Suspense fallback={<ProfileTitleSkeleton />}>
            <ProfileTitle params={params} />
          </Suspense>
        </div>
        <Suspense fallback={<ProfileSkeleton />}>
          <ProfileDetails params={params} />
          <Suspense fallback={<FeedSkeleton bare />}>
            <ProfilePosts params={params} />
          </Suspense>
        </Suspense>
      </div>
    </ColumnLayout>
  );
}
