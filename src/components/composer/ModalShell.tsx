"use client";

import {
  useId,
  useLayoutEffect,
  useRef,
  type MouseEvent,
  type PointerEvent,
  type SyntheticEvent,
} from "react";
import { useRouter } from "next/navigation";
import Composer, { type ComposerHandle } from "@/components/composer/Composer";
import type { UserSummary } from "@/lib/users";
import { highlightPost } from "@/lib/new-post-highlight";
import type { Post } from "@/lib/posts";
import { useResetOnHide } from "@/lib/use-reset-on-hide";
import styles from "./ModalShell.module.css";

/** Matches the close transition in ModalShell.module.css. */
const EXIT_MS = 150;

/**
 * Highlights a post once the history entry under the modal is back. The
 * browser restores that entry's scroll position on the traversal, so the
 * feed's "scroll to the new post if off-screen" check must run after it.
 */
function highlightAfterBack(id: string) {
  let done = false;
  function run() {
    if (done) return;
    done = true;
    window.removeEventListener("popstate", run);
    clearTimeout(fallback);
    requestAnimationFrame(() => requestAnimationFrame(() => highlightPost(id)));
  }
  window.addEventListener("popstate", run);
  const fallback = setTimeout(run, 1000);
}

/** The composer in a native modal <dialog>, opened over the current page by
 *  an intercepted client-side navigation to /create. */
export default function ModalShell({ user }: { user: UserSummary }) {
  const router = useRouter();
  const titleId = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const composerRef = useRef<ComposerHandle>(null);
  /** Set once closing has started (or the modal is hidden), so
   *  router.back() runs at most once per open. */
  const closingRef = useRef(false);
  /** A click only counts as a backdrop click if it also started there. */
  const pressedBackdropRef = useRef(false);
  // With cacheComponents the slot isn't unmounted when it returns to
  // default: the router hides it in an <Activity> (back/forward cache).
  // Remount the composer while hidden, so every open starts fresh (a saved
  // session draft is still restored).
  const composerKey = useResetOnHide();
  /** The delayed router.back() of a close in progress. */
  const backTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined,
  );

  // Runs on every open: the first mount and each time Activity shows the
  // slot again (back/forward). The cleanup runs when it's hidden, e.g. by
  // router.back() or the browser Back button: close the dialog there, so it
  // doesn't stay in the top layer (inert page, scroll lock), without
  // navigating again.
  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    closingRef.current = false;
    if (!dialog.open) dialog.showModal();
    composerRef.current?.focus();
    return () => {
      closingRef.current = true;
      // Hidden by other means (e.g. browser Back during the exit
      // transition): don't go back a second time.
      clearTimeout(backTimerRef.current);
      if (dialog.open) dialog.close();
    };
  }, []);

  // Focus the textarea of a composer remounted by the key above (in dev,
  // Strict Mode's simulated unmount remounts it right after the first focus).
  useLayoutEffect(() => {
    if (dialogRef.current?.open) composerRef.current?.focus();
  }, [composerKey]);

  function close(beforeBack?: () => void) {
    const dialog = dialogRef.current;
    if (!dialog || closingRef.current) return;
    closingRef.current = true;
    // Focus returns natively to the element that opened the dialog.
    dialog.close();
    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    backTimerRef.current = setTimeout(
      () => {
        beforeBack?.();
        router.back();
      },
      reduceMotion ? 0 : EXIT_MS,
    );
  }

  function onPosted(post: Post) {
    close(() => highlightAfterBack(post.id));
  }

  // Esc: always handled by the composer (dirty check / hide the confirm bar).
  function onCancel(event: SyntheticEvent<HTMLDialogElement>) {
    // Chrome makes a repeated Esc without user activation uncancelable; the
    // dialog then closes anyway and onClose takes over (the text is already
    // kept as a session draft).
    if (!event.cancelable) return;
    event.preventDefault();
    if (!closingRef.current) composerRef.current?.escape();
  }

  // Closed without going through close(): navigate back to match.
  function onClose() {
    // The close event is async: ignore it if the slot was hidden meanwhile,
    // or already shown (and reopened) again.
    if (closingRef.current || dialogRef.current?.open) return;
    closingRef.current = true;
    router.back();
  }

  function onPointerDown(event: PointerEvent<HTMLDialogElement>) {
    pressedBackdropRef.current = event.target === event.currentTarget;
  }

  function onClick(event: MouseEvent<HTMLDialogElement>) {
    // The form fills the dialog, so only backdrop clicks target the dialog.
    if (event.target !== event.currentTarget || !pressedBackdropRef.current) {
      return;
    }
    if (!closingRef.current) composerRef.current?.requestDismiss();
  }

  return (
    <dialog
      ref={dialogRef}
      className={styles.dialog}
      aria-labelledby={titleId}
      onCancel={onCancel}
      onClose={onClose}
      onPointerDown={onPointerDown}
      onClick={onClick}
    >
      <Composer
        author={user}
        key={composerKey}
        ref={composerRef}
        variant="modal"
        titleId={titleId}
        // Only ever rendered in the browser (intercepted client navigation),
        // so the session draft can be read on mount.
        restoreDraft
        onDismiss={() => close()}
        onPosted={onPosted}
      />
    </dialog>
  );
}
