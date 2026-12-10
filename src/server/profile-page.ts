import "server-only";
import { cache } from "react";
import { notFound } from "next/navigation";
import type { Profile, UserSummary } from "@/lib/users";
import { getCurrentUser } from "@/server/current-user";
import { getProfile, parseHandle } from "@/server/users";

export type ProfilePageData = {
  profile: Profile;
  /** The signed-in user, or null when signed out. */
  viewer: UserSummary | null;
};

/**
 * The profile /u/[handle] shows, for the current viewer. Handles are
 * case-insensitive (/u/Ada and /u/@ada are /u/ada). Calls notFound() for an
 * unknown handle. Reads the session, so call it inside <Suspense> (or
 * generateMetadata); deduplicated per request.
 */
export const getProfilePageData = cache(
  async (rawHandle: string): Promise<ProfilePageData> => {
    const handle = parseHandle(rawHandle);
    if (!handle) notFound();
    const user = await getCurrentUser();
    const profile = await getProfile(handle, user?.id ?? null);
    if (!profile) notFound();
    return {
      profile,
      viewer: user && { name: user.name, handle: user.handle },
    };
  },
);
