/* ---------- Follow changes across the page ----------
   The same person can have several Follow buttons on screen (profile
   header, a list row, the sidebar). Lists keep their first rows in client
   state, so a row's server props can be stale; when a follow or unfollow
   succeeds, every mounted button for that handle hears about it. Nothing
   is stored: buttons mounted later start from their server props. */

type FollowListener = (handle: string, following: boolean) => void;

const listeners = new Set<FollowListener>();

export function subscribeFollowChanges(listener: FollowListener) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function publishFollowChange(handle: string, following: boolean) {
  listeners.forEach((listener) => listener(handle, following));
}
