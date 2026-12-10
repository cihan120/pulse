import type { Metadata } from "next";
import ConnectionsPage from "@/components/users/ConnectionsPage";
import { getProfilePageData } from "@/server/profile-page";

export async function generateMetadata({
  params,
}: PageProps<"/u/[handle]/following">): Promise<Metadata> {
  const { handle } = await params;
  const { profile } = await getProfilePageData(handle);
  return {
    title: `People followed by ${profile.name} (@${profile.handle}) on Pulse`,
    alternates: { canonical: `/u/${profile.handle}/following` },
  };
}

export default function FollowingPage({ params }: PageProps<"/u/[handle]/following">) {
  return <ConnectionsPage params={params} kind="following" />;
}
