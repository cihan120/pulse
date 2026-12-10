/** What client components get to know about the signed-in user. Narrower
 *  than the server's CurrentUser on purpose: pass only what the UI shows. */
export type UserSummary = {
  name: string;
  /** Without the leading "@". */
  handle: string;
};
