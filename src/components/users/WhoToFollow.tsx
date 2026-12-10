import { Suspense } from "react";
import SidebarBoundary from "@/components/users/SidebarBoundary";
import SuggestionsSkeleton from "@/components/users/SuggestionsSkeleton";
import WhoToFollowCard from "@/components/users/WhoToFollowCard";
import { getCurrentUser } from "@/server/current-user";
import { getSuggestedUsers } from "@/server/users";

type WhoToFollowProps = {
  /** Resolves to true when the page already shows suggestions (no
   *  duplicates). Called inside the Suspense boundary, so it may read
   *  request data. */
  hideWhen?: () => Promise<boolean>;
  /** Resolves to a handle to leave out (e.g. the profile being viewed).
   *  Called inside the Suspense boundary. */
  excludeHandle?: () => Promise<string | null>;
};

// Reads the session (request data), so it renders inside the Suspense
// boundary below.
async function Suggestions({ hideWhen, excludeHandle }: WhoToFollowProps) {
  if (hideWhen && (await hideWhen())) return null;
  const viewer = await getCurrentUser();
  const exclude = excludeHandle ? await excludeHandle() : null;
  const users = await getSuggestedUsers(viewer?.id ?? null, 3, exclude);
  if (users.length === 0) return null;

  return <WhoToFollowCard users={users} signedIn={viewer !== null} />;
}

/**
 * The "Who to follow" sidebar card: three people the viewer doesn't follow
 * yet (the most followed ones when signed out). Streams on its own, and is
 * left out if it fails or has no one to suggest.
 */
export default function WhoToFollow({ hideWhen, excludeHandle }: WhoToFollowProps) {
  return (
    <SidebarBoundary>
      <Suspense fallback={<SuggestionsSkeleton />}>
        <Suggestions hideWhen={hideWhen} excludeHandle={excludeHandle} />
      </Suspense>
    </SidebarBoundary>
  );
}
