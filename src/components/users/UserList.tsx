"use client";

import { useState } from "react";
import UserRow from "@/components/users/UserRow";
import type { UserListItem } from "@/lib/users";
import styles from "./UserList.module.css";

type UserListProps = {
  users: UserListItem[];
  signedIn: boolean;
  /** The list's accessible name, e.g. "Followers". */
  label: string;
  variant?: "default" | "compact";
  /** Hairlines between rows. */
  divided?: boolean;
  className?: string;
};

/**
 * A list of UserRows. The first rows from the server are kept: following
 * someone refreshes the page's data, which would otherwise drop them from a
 * suggestions list (or an unfollowed account from your Following list)
 * under the pointer. A row stays, showing its new state, so the action can
 * be undone; the next visit shows a fresh list.
 */
export default function UserList({
  users,
  signedIn,
  label,
  variant = "default",
  divided = true,
  className,
}: UserListProps) {
  const [rows] = useState(users);

  return (
    <ul
      className={[styles.list, divided && styles.divided, className]
        .filter(Boolean)
        .join(" ")}
      aria-label={label}
    >
      {rows.map((user) => (
        <li key={user.handle}>
          <UserRow user={user} signedIn={signedIn} variant={variant} />
        </li>
      ))}
    </ul>
  );
}
