import "server-only";
import { cache } from "react";
import { eq } from "drizzle-orm";
import { users } from "@/db/schema";
import { CURRENT_USER_HANDLE } from "@/db/seed-data";
import { db } from "@/server/db";

export type CurrentUser = { id: string; name: string; handle: string };

/**
 * The signed-in user, or null when signed out. Until auth exists this is
 * always the seeded @pulseuser; this is the one place to swap for a
 * session lookup. Deduplicated per request.
 */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const [user] = await db
    .select({ id: users.id, name: users.name, handle: users.handle })
    .from(users)
    .where(eq(users.handle, CURRENT_USER_HANDLE))
    .limit(1);
  if (!user) {
    throw new Error(
      `User @${CURRENT_USER_HANDLE} not found. Run \`npm run db:setup\` to create and seed the database.`,
    );
  }
  return user;
});
