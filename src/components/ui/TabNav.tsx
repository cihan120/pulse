"use client";

import { useState } from "react";
import Link from "next/link";
import styles from "./TabNav.module.css";

type TabNavItem = { href: string; label: string };

type TabNavProps = {
  /** The nav landmark's name, e.g. "Feeds". */
  label: string;
  items: TabNavItem[];
  /** The href of the page being shown. */
  current: string;
  /** The first row of a card: round the top corners of the hover tint. */
  atTop?: boolean;
};

/**
 * Tabs as links: each one is its own URL (shareable, works with back and
 * forward and without JS), marked with aria-current. Not ARIA tabs, which
 * promise in-page panels. The indicator moves on click, before the next
 * page has arrived.
 */
export default function TabNav({
  label,
  items,
  current,
  atTop = false,
}: TabNavProps) {
  // The tab that was clicked, until the page it opens has arrived.
  const [pending, setPending] = useState<string | null>(null);
  const [lastCurrent, setLastCurrent] = useState(current);
  if (current !== lastCurrent) {
    setLastCurrent(current);
    setPending(null);
  }
  const active = pending ?? current;

  return (
    <nav aria-label={label} className={atTop ? styles.atTop : undefined}>
      <ul className={styles.list}>
        {items.map((item) => (
          <li key={item.href} className={styles.item}>
            <Link
              href={item.href}
              className={styles.link}
              aria-current={item.href === active ? "page" : undefined}
              // The tabs sit at the top of the page: switching shouldn't jump.
              scroll={false}
              onClick={(event) => {
                if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
                  return;
                }
                setPending(item.href === current ? null : item.href);
              }}
            >
              <span className={styles.label}>{item.label}</span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
