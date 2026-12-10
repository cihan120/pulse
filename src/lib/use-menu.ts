import {
  useEffect,
  useRef,
  useState,
  type FocusEvent,
  type KeyboardEvent,
} from "react";
import { flushSync } from "react-dom";

/* ---------- Dropdown menu behaviour ----------
   Shared by the header's UserMenu and the post "More" menu: a trigger
   button and a panel whose focusable items carry `data-menu-item`.
   Arrow keys, Home and End move between items, Escape closes and returns
   focus to the trigger, and the panel closes when focus or a pointer press
   lands outside it. */

export function useMenu() {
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

  /** Opens the panel and focuses its first or last item. */
  function openAndFocus(which: "first" | "last") {
    // Commit the open state first so the panel is visible (focusable).
    flushSync(() => setOpen(true));
    const items = getItems();
    (which === "first" ? items[0] : items[items.length - 1])?.focus();
  }

  function onTriggerKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      openAndFocus("first");
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      openAndFocus("last");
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

  return {
    open,
    setOpen,
    wrapperRef,
    triggerRef,
    panelRef,
    close,
    openAndFocus,
    onTriggerKeyDown,
    onPanelKeyDown,
    onBlur,
  };
}
