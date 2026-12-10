/** A comment as the UI renders it, for one viewer. Loaded by `@/server/comments`. */
export type Comment = {
  id: string;
  author: {
    name: string;
    /** Without the leading "@". */
    handle: string;
  };
  body: string;
  /** ISO 8601 timestamp. */
  createdAt: string;
  /** The viewer may delete it: they wrote the comment or the post. */
  canDelete: boolean;
};
