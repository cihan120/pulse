/** What client components get to know about the signed-in user. Narrower
 *  than the server's CurrentUser on purpose: pass only what the UI shows. */
export type UserSummary = {
  name: string;
  /** Without the leading "@". */
  handle: string;
};

/** A user's profile as one viewer sees it. Loaded by `@/server/users`. */
export type Profile = {
  name: string;
  /** Without the leading "@". */
  handle: string;
  /** May be empty, and may contain line breaks (at most 3). */
  bio: string;
  /** When the account was created, ISO 8601. */
  joinedAt: string;
  counts: { posts: number; followers: number; following: number };
  /** The viewer is this user (show "Edit profile" instead of Follow). */
  isSelf: boolean;
  /** The viewer follows this user. False when signed out or for oneself. */
  isFollowing: boolean;
  /** This user follows the viewer ("Follows you"). False when signed out. */
  followsYou: boolean;
};

/** A row in a followers, following or suggestions list, for one viewer. */
export type UserListItem = {
  name: string;
  handle: string;
  bio: string;
  /** The viewer follows this user. False when signed out or for oneself. */
  isFollowing: boolean;
  /** The viewer is this user (offer no Follow button). */
  isSelf: boolean;
};
