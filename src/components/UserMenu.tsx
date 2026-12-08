"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
  type FocusEvent,
  type KeyboardEvent,
} from "react";
import { flushSync } from "react-dom";
import Link from "next/link";
import {
  Bookmark,
  ChevronDown,
  LogOut,
  Settings,
  User,
  type LucideIcon,
} from "lucide-react";
import styles from "./UserMenu.module.css";

// Placeholder until auth exists.
const currentUser = { name: "Pulse User", handle: "@pulseuser" };

const links: { href: string; label: string; icon: LucideIcon }[] = [
  { href: "/profile", label: "Profile", icon: User },
  { href: "/saved", label: "Saved", icon: Bookmark },
  { href: "/settings", label: "Settings", icon: Settings },
];

function getInitials(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word.charAt(0).toUpperCase())
    .join("");
}

function Avatar({ name, large = false }: { name: string; large?: boolean }) {
  const initials = getInitials(name);
  return (
    <span
      className={`${styles.avatar} ${large ? styles.avatarLarge : ""}`}
      aria-hidden="true"
    >
      {initials || <User size={large ? 20 : 16} />}
    </span>
  );
}

export default function UserMenu() {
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
        <Avatar name={currentUser.name} />
        <ChevronDown className={styles.chevron} size={16} aria-hidden="true" />
      </button>

      <div
        ref={panelRef}
        id={panelId}
        className={`${styles.panel} ${open ? styles.open : ""}`}
        onKeyDown={onPanelKeyDown}
      >
        <div className={styles.header}>
          <Avatar name={currentUser.name} large />
          <div className={styles.identity}>
            <p className={styles.name} title={currentUser.name}>
              {currentUser.name}
            </p>
            <p className={styles.handle}>{currentUser.handle}</p>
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
            <button
              type="button"
              className={styles.item}
              data-menu-item
              // Placeholder: no auth yet, so logging out just closes the menu.
              onClick={() => close({ restoreFocus: true })}
            >
              <LogOut className={styles.itemIcon} size={18} aria-hidden="true" />
              Log out
            </button>
          </li>
        </ul>
      </div>
    </div>
  );
}
