import type { Metadata } from "next";
import ConnectionsPage from "@/components/users/ConnectionsPage";
import { getProfilePageData } from "@/server/profile-page";

export async function generateMetadata({
  params,
}: PageProps<"/u/[handle]/followers">): Promise<Metadata> {
  const { handle } = await params;
  const { profile } = await getProfilePageData(handle);
  return {
    title: `People following ${profile.name} (@${profile.handle}) on Pulse`,
    alternates: { canonical: `/u/${profile.handle}/followers` },
  };
}

export default function FollowersPage({ params }: PageProps<"/u/[handle]/followers">) {
  return <ConnectionsPage params={params} kind="followers" />;
}
