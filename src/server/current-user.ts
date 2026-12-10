import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { loginPath } from "@/lib/safe-redirect";
import { getSession, type SessionUser } from "@/server/auth/session";

export type CurrentUser = SessionUser;

/**
 * The signed-in user, or null when signed out. Reads the session cookie,
 * so call it inside a <Suspense> boundary or a Server Action (never inside
 * "use cache"; pass `user.id` into cached functions instead). Deduplicated
 * per render.
 */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const session = await getSession();
  return session?.user ?? null;
});

/**
 * The signed-in user, or a redirect to /login that returns to `returnTo`
 * afterwards. For pages that only make sense signed in.
 */
export async function requireCurrentUser(returnTo: string): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect(loginPath(returnTo));
  return user;
}
