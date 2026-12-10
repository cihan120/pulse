import Link from "next/link";
import { LogIn } from "lucide-react";
import UserMenu from "@/components/header/UserMenu";
import { getCurrentUser } from "@/server/current-user";
import styles from "./Header.module.css";

/** The account menu when signed in, a "Log in" link when not. Reads the
 *  session, so the Header renders it inside a Suspense boundary (with
 *  AccountPlaceholder as the fallback). */
export default async function HeaderAccount() {
  const user = await getCurrentUser();
  if (!user) {
    return (
      <Link className={styles.logIn} href="/login">
        <LogIn className={styles.logInIcon} size={18} aria-hidden="true" />
        <span className="visuallyHiddenBelowSm">Log in</span>
      </Link>
    );
  }
  return <UserMenu user={{ name: user.name, handle: user.handle }} />;
}

/** Same footprint as the account menu trigger, so nothing shifts when the
 *  session has been read. */
export function AccountPlaceholder() {
  return (
    <span className={styles.accountPlaceholder} aria-hidden="true">
      <span className={styles.placeholderAvatar} />
    </span>
  );
}
