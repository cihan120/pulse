"use client";

import { startTransition, useEffect, useOptimistic, useState } from "react";
import { useRouter } from "next/navigation";
import { UserCheck, UserMinus, UserPlus } from "lucide-react";
import { announce } from "@/lib/announce";
import { publishFollowChange, subscribeFollowChanges } from "@/lib/follow-sync";
import { loginPath } from "@/lib/safe-redirect";
import { setFollowing, type FollowResult } from "@/server/profile-actions";
import styles from "./FollowButton.module.css";

type FollowButtonProps = {
  /** Without the "@". */
  handle: string;
  initialFollowing: boolean;
  /** Signed out, the button goes to log in. */
  signedIn: boolean;
  /** sm: list rows and the sidebar; md: the profile header (with an icon). */
  size?: "sm" | "md";
};

type FollowError = Extract<FollowResult, { ok: false }>["error"];

function failureMessage(handle: string, follow: boolean, error: FollowError | null) {
  if (error === "notFound") return "This account no longer exists.";
  if (error === "rateLimited") {
    return "You're doing that too fast. Wait a moment and try again.";
  }
  return `Couldn't ${follow ? "follow" : "unfollow"} @${handle}. Try again.`;
}

/**
 * Follow / Following toggle. Updates optimistically like the post
 * reactions: the label flips at once, and reverts (with an announcement) if
 * the server says no. Never rendered for the viewer's own account.
 *
 * Not an aria-pressed toggle: the visible label changes, so the accessible
 * name does too ("Follow @ada", "Following @ada"). The "Unfollow" hover
 * label is decorative.
 */
export default function FollowButton({
  handle,
  initialFollowing,
  signedIn,
  size = "sm",
}: FollowButtonProps) {
  const router = useRouter();

  // The last confirmed state. Starts from the server, follows fresh server
  // props, and is also set by successful toggles: a list kept in client
  // state can pass stale props.
  const [confirmed, setConfirmed] = useState(initialFollowing);
  const [lastInitial, setLastInitial] = useState(initialFollowing);
  if (initialFollowing !== lastInitial) {
    setLastInitial(initialFollowing);
    setConfirmed(initialFollowing);
  }
  const [following, setOptimisticFollowing] = useOptimistic(confirmed);
  // Right after following, the pointer (or focus) is still on the button:
  // don't turn it into a red "Unfollow" until it has left.
  const [justFollowed, setJustFollowed] = useState(false);

  // Another button for the same person (header, row, sidebar) succeeded.
  useEffect(
    () =>
      subscribeFollowChanges((changed, value) => {
        if (changed === handle) setConfirmed(value);
      }),
    [handle],
  );

  function goToLogin() {
    const { pathname, search } = window.location;
    router.push(loginPath(`${pathname}${search}`));
  }

  // Rapid clicks each start their own transition; the last one decides the
  // optimistic value, and Server Actions run in order, so the server ends
  // up matching the last click.
  function onClick() {
    if (!signedIn) {
      goToLogin();
      return;
    }
    const next = !following;
    setJustFollowed(next);
    startTransition(async () => {
      setOptimisticFollowing(next);
      let result: FollowResult | null;
      try {
        result = await setFollowing(handle, next);
      } catch {
        result = null;
      }
      if (result?.ok) {
        startTransition(() => setConfirmed(next));
        publishFollowChange(handle, next);
        announce(next ? `Following @${handle}.` : `Unfollowed @${handle}.`);
        return;
      }
      if (result?.error === "signedOut") {
        goToLogin();
        return;
      }
      announce(failureMessage(handle, next, result?.error ?? null));
    });
  }

  const md = size === "md";

  return (
    <button
      type="button"
      className={`${styles.button} ${styles[size]}`}
      data-state={following ? "following" : "follow"}
      data-just-followed={(following && justFollowed) || undefined}
      onClick={onClick}
      onPointerLeave={() => setJustFollowed(false)}
      onBlur={() => setJustFollowed(false)}
    >
      {md && (
        <span className={styles.icons} aria-hidden="true">
          {following ? (
            <>
              <UserCheck className={styles.idle} size={16} />
              <UserMinus className={styles.hover} size={16} />
            </>
          ) : (
            <UserPlus size={16} />
          )}
        </span>
      )}
      {/* Both labels share one grid cell, so the button is always as wide
          as its longest label and nothing shifts on toggle. */}
      <span className={styles.labels}>
        <span className={styles.idle}>{following ? "Following" : "Follow"}</span>
        <span className={styles.hover} aria-hidden="true">
          {following ? "Unfollow" : "Following"}
        </span>
      </span>
      <span className="visuallyHidden"> @{handle}</span>
    </button>
  );
}
