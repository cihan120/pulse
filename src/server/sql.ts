import "server-only";
import { eq, sql, type Column, type SQLWrapper } from "drizzle-orm";

/* ---------- Boolean columns ----------
   SQLite has no boolean type: conditions select as 0 or 1. These map them
   to booleans, for the viewer-dependent flags of posts and users (liked,
   isOwn, isFollowing, isSelf...). */

/** A condition, selected as a boolean. */
export function boolColumn(condition: SQLWrapper) {
  return sql<boolean>`${condition}`.mapWith(Boolean);
}

/** Always false: a viewer-dependent flag when signed out. */
export function falseColumn() {
  return sql<boolean>`0`.mapWith(Boolean);
}

/** `column` is the viewer (e.g. the post's author or the user in the row);
 *  false when signed out. */
export function isViewerColumn(column: Column, viewerId: string | null) {
  return viewerId ? boolColumn(eq(column, viewerId)) : falseColumn();
}
