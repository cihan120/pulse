"use client";

import type { MouseEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Avatar from "@/components/ui/Avatar";
import FollowButton from "@/components/ui/FollowButton";
import type { UserListItem } from "@/lib/users";
import tag from "@/components/ui/Tag.module.css";
import styles from "./UserRow.module.css";

type UserRowProps = {
  user: UserListItem;
  /** Signed out, Follow goes to log in. */
  signedIn: boolean;
  /** compact: no bio, for the sidebar and suggestion lists. */
  variant?: "default" | "compact";
};

/** Whether a click started on a link or button inside the row. */
function isFromInteractive(target: EventTarget) {
  return target instanceof Element && target.closest("a, button") !== null;
}

/**
 * A person in a list: avatar, name, handle, bio and a Follow button. The
 * whole row opens the profile with a pointer, like a PostCard; keyboard
 * and screen reader users get there through the name link.
 */
export default function UserRow({ user, signedIn, variant = "default" }: UserRowProps) {
  const router = useRouter();
  const href = `/u/${user.handle}`;
  const compact = variant === "compact";

  function onClick(event: MouseEvent<HTMLDivElement>) {
    if (isFromInteractive(event.target)) return;
    if (window.getSelection()?.toString()) return;
    if (event.ctrlKey || event.metaKey || event.shiftKey) {
      window.open(href, "_blank", "noopener");
      return;
    }
    router.push(href);
  }

  function onAuxClick(event: MouseEvent<HTMLDivElement>) {
    if (event.button !== 1 || isFromInteractive(event.target)) return;
    window.open(href, "_blank", "noopener");
  }

  return (
    <div
      className={`${styles.row} ${compact ? styles.compact : ""}`}
      onClick={onClick}
      onAuxClick={onAuxClick}
    >
      <Link href={href} className={styles.avatarLink} tabIndex={-1} aria-hidden="true">
        <Avatar name={user.name} handle={user.handle} size={compact ? "md" : "post"} />
      </Link>

      <div className={styles.text}>
        <div className={styles.nameLine}>
          <Link href={href} className={styles.name} title={user.name}>
            {user.name}
          </Link>
          {user.isSelf && <span className={tag.tag}>You</span>}
        </div>
        <p className={styles.handle}>@{user.handle}</p>
      </div>

      {!user.isSelf && (
        <div className={styles.action}>
          <FollowButton
            handle={user.handle}
            initialFollowing={user.isFollowing}
            signedIn={signedIn}
          />
        </div>
      )}

      {!compact && user.bio && <p className={styles.bio}>{user.bio}</p>}
    </div>
  );
}
