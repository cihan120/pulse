"use client";

import { useId } from "react";
import { useFormStatus } from "react-dom";
import Link from "next/link";
import {
  Bookmark,
  ChevronDown,
  Loader2,
  LogOut,
  Settings,
  User,
  type LucideIcon,
} from "lucide-react";
import Avatar from "@/components/ui/Avatar";
import { useMenu } from "@/lib/use-menu";
import type { UserSummary } from "@/lib/users";
import { logOut } from "@/server/auth-actions";
import menu from "@/components/ui/Menu.module.css";
import styles from "./UserMenu.module.css";

function menuLinks(user: UserSummary): { href: string; label: string; icon: LucideIcon }[] {
  return [
    { href: `/u/${user.handle}`, label: "Profile", icon: User },
    { href: "/saved", label: "Saved", icon: Bookmark },
    { href: "/settings", label: "Settings", icon: Settings },
  ];
}

/** Submit button of the log-out form; shows progress until the signed-out
 *  page has loaded. */
function LogOutButton() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      className={`${menu.item} ${styles.logOut}`}
      data-menu-item
      aria-disabled={pending || undefined}
      // A second submit while the first is in flight would do nothing new.
      onClick={(event) => pending && event.preventDefault()}
    >
      {pending ? (
        <Loader2
          className={`${menu.itemIcon} ${styles.spinner}`}
          size={18}
          aria-hidden="true"
        />
      ) : (
        <LogOut className={menu.itemIcon} size={18} aria-hidden="true" />
      )}
      {pending ? "Logging out…" : "Log out"}
    </button>
  );
}

export default function UserMenu({ user }: { user: UserSummary }) {
  const panelId = useId();
  const {
    open,
    setOpen,
    wrapperRef,
    triggerRef,
    panelRef,
    close,
    onTriggerKeyDown,
    onPanelKeyDown,
    onBlur,
  } = useMenu();

  return (
    <div className={styles.wrapper} ref={wrapperRef} onBlur={onBlur}>
      <button
        ref={triggerRef}
        type="button"
        className={styles.trigger}
        aria-label="Account menu"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((value) => !value)}
        onKeyDown={onTriggerKeyDown}
      >
        <Avatar name={user.name} handle={user.handle} />
        <ChevronDown className={styles.chevron} size={16} aria-hidden="true" />
      </button>

      <div
        ref={panelRef}
        id={panelId}
        className={`${menu.panel} ${styles.panel} ${open ? menu.open : ""}`}
        onKeyDown={onPanelKeyDown}
      >
        <div className={styles.header}>
          <Avatar name={user.name} handle={user.handle} size="md" />
          <div className={styles.identity}>
            <p className={styles.name} title={user.name}>
              {user.name}
            </p>
            <p className={styles.handle}>@{user.handle}</p>
          </div>
        </div>

        <hr className={styles.divider} />

        <ul className={menu.list}>
          {menuLinks(user).map(({ href, label, icon: Icon }) => (
            <li key={href}>
              <Link
                href={href}
                className={menu.item}
                data-menu-item
                onClick={() => close()}
              >
                <Icon className={menu.itemIcon} size={18} aria-hidden="true" />
                {label}
              </Link>
            </li>
          ))}
        </ul>

        <hr className={styles.divider} />

        <ul className={menu.list}>
          <li>
            {/* A form, so logging out also works before hydration. */}
            <form action={logOut}>
              <LogOutButton />
            </form>
          </li>
        </ul>
      </div>
    </div>
  );
}
