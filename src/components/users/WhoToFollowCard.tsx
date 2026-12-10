"use client";

import { useId, useSyncExternalStore } from "react";
import UserList from "@/components/users/UserList";
import {
  getServerSuggestionsInView,
  getSuggestionsInView,
  subscribeSuggestionsInView,
} from "@/lib/suggestions-in-view";
import type { UserListItem } from "@/lib/users";
import styles from "./WhoToFollow.module.css";

type WhoToFollowCardProps = {
  users: UserListItem[];
  signedIn: boolean;
};

export default function WhoToFollowCard({ users, signedIn }: WhoToFollowCardProps) {
  const headingId = useId();
  // The page lists suggestions itself (an empty state kept on screen).
  const hidden = useSyncExternalStore(
    subscribeSuggestionsInView,
    getSuggestionsInView,
    getServerSuggestionsInView,
  );
  if (hidden) return null;
  return (
    <aside className={styles.card} aria-labelledby={headingId}>
      <h2 id={headingId} className={styles.heading}>
        Who to follow
      </h2>
      <UserList
        users={users}
        signedIn={signedIn}
        label="Suggested accounts"
        variant="compact"
        divided={false}
        className={styles.list}
      />
    </aside>
  );
}
