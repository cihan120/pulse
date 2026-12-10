"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
  type FocusEvent,
  type KeyboardEvent,
} from "react";
import { flushSync, useFormStatus } from "react-dom";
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
import type { UserSummary } from "@/lib/users";
import { logOut } from "@/server/auth-actions";
import styles from "./UserMenu.module.css";

const links: { href: string; label: string; icon: LucideIcon }[] = [
  { href: "/profile", label: "Profile", icon: User },
  { href: "/saved", label: "Saved", icon: Bookmark },
  { href: "/settings", label: "Settings", icon: Settings },
];

/** Submit button of the log-out form; shows progress until the signed-out
 *  page has loaded. */
function LogOutButton() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      className={styles.item}
      data-menu-item
      aria-disabled={pending || undefined}
      // A second submit while the first is in flight would do nothing new.
      onClick={(event) => pending && event.preventDefault()}
    >
      {pending ? (
        <Loader2
          className={`${styles.itemIcon} ${styles.spinner}`}
          size={18}
          aria-hidden="true"
        />
      ) : (
        <LogOut className={styles.itemIcon} size={18} aria-hidden="true" />
      )}
      {pending ? "Logging out…" : "Log out"}
    </button>
  );
}

export default function UserMenu({ user }: { user: UserSummary }) {
  const panelId = useId();
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  // Close on pointerdown anywhere outside the menu.
  useEffect(() => {
    if (!open) return;
    function onPointerDown(event: PointerEvent) {
      if (!wrapperRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  function getItems() {
    return Array.from(
      panelRef.current?.querySelectorAll<HTMLElement>("[data-menu-item]") ?? [],
    );
  }

  function close({ restoreFocus = false } = {}) {
    setOpen(false);
    if (restoreFocus) triggerRef.current?.focus();
  }

  function onTriggerKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      // Commit the open state first so the panel is visible (focusable).
      flushSync(() => setOpen(true));
      getItems()[0]?.focus();
    } else if (event.key === "Escape" && open) {
      event.preventDefault();
      close();
    }
  }

  function onPanelKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const items = getItems();
    const index = items.indexOf(document.activeElement as HTMLElement);
    let next: HTMLElement | undefined;

    switch (event.key) {
      case "ArrowDown":
        next = items[(index + 1) % items.length];
        break;
      case "ArrowUp":
        next = items[(index - 1 + items.length) % items.length];
        break;
      case "Home":
        next = items[0];
        break;
      case "End":
        next = items[items.length - 1];
        break;
      case "Escape":
        event.preventDefault();
        close({ restoreFocus: true });
        return;
      default:
        return;
    }
    event.preventDefault();
    next?.focus();
  }

  // Close when focus moves to another element outside the menu. A null
  // relatedTarget (e.g. clicking non-focusable panel text, or Safari not
  // focusing clicked links) is left to the outside-pointerdown handler.
  function onBlur(event: FocusEvent<HTMLDivElement>) {
    const target = event.relatedTarget as Node | null;
    if (open && target && !wrapperRef.current?.contains(target)) {
      setOpen(false);
    }
  }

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
        className={`${styles.panel} ${open ? styles.open : ""}`}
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

        <ul className={styles.list}>
          {links.map(({ href, label, icon: Icon }) => (
            <li key={href}>
              <Link
                href={href}
                className={styles.item}
                data-menu-item
                onClick={() => close()}
              >
                <Icon className={styles.itemIcon} size={18} aria-hidden="true" />
                {label}
              </Link>
            </li>
          ))}
        </ul>

        <hr className={styles.divider} />

        <ul className={styles.list}>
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
