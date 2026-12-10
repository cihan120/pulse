import UserList from "@/components/users/UserList";
import type { UserListItem } from "@/lib/users";
import styles from "./SuggestionsBox.module.css";

type SuggestionsBoxProps = {
  users: UserListItem[];
  signedIn: boolean;
};

/** People to follow inside an empty state (an empty Following feed or
 *  list): a small bordered list of compact rows. Nothing when empty. */
export default function SuggestionsBox({ users, signedIn }: SuggestionsBoxProps) {
  if (users.length === 0) return null;
  return (
    <UserList
      users={users}
      signedIn={signedIn}
      label="Suggested accounts"
      variant="compact"
      className={styles.box}
    />
  );
}
