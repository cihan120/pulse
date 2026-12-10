"use client";

import { startTransition, useEffect, useId, useRef, useState } from "react";
import {
  AlertCircle,
  Check,
  Link2,
  MoreHorizontal,
  Trash2,
} from "lucide-react";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import menu from "@/components/ui/Menu.module.css";
import { announce } from "@/lib/announce";
import { useMenu } from "@/lib/use-menu";
import { deletePost, type DeletePostResult } from "@/server/post-actions";
import styles from "./PostMenu.module.css";

/** How long "Link copied" shows before the menu closes. */
const COPIED_MS = 1000;
/** Matches the panel's fade-out in Menu.module.css (plus a frame). */
const PANEL_EXIT_MS = 150;

type DeleteError = Exclude<
  Extract<DeletePostResult, { ok: false }>["error"],
  "notFound"
>;

const DELETE_ERRORS: Record<DeleteError, string> = {
  signedOut: "You're signed out. Log in and try again.",
  forbidden: "You can only delete your own posts.",
  rateLimited: "You're deleting posts too fast. Wait a minute and try again.",
};

type PostMenuProps = {
  postId: string;
  authorName: string;
  /** The viewer wrote the post: offer Delete. */
  isOwn: boolean;
  /** Called once the post has been deleted (the card is about to go). */
  onDeleted?: () => void;
};

/**
 * The ⋯ menu on a post (WAI-ARIA menu button): Copy link for everyone,
 * Delete post (with a confirmation) for the author.
 */
export default function PostMenu({
  postId,
  authorName,
  isOwn,
  onDeleted,
}: PostMenuProps) {
  const menuId = useId();
  const {
    open,
    wrapperRef,
    triggerRef,
    panelRef,
    close,
    openAndFocus,
    onTriggerKeyDown,
    onPanelKeyDown,
    onBlur,
  } = useMenu();
  const [copyState, setCopyState] = useState<"copied" | "failed" | null>(null);
  const [confirming, setConfirming] = useState(false);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined,
  );

  useEffect(() => () => clearTimeout(copyTimerRef.current), []);

  // Mouse, Enter and Space: open with focus on the first item.
  function onTriggerClick() {
    if (open) close();
    else openAndFocus("first");
  }

  async function copyLink() {
    const url = new URL(`/post/${postId}`, window.location.origin).href;
    let copied = true;
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      copied = false;
    }
    setCopyState(copied ? "copied" : "failed");
    announce(copied ? "Link copied." : "Couldn't copy the link.");

    // Show the result in place for a moment, then close (back to the
    // trigger if focus is still in the menu).
    clearTimeout(copyTimerRef.current);
    copyTimerRef.current = setTimeout(() => {
      const focusInMenu = panelRef.current?.contains(document.activeElement);
      close({ restoreFocus: focusInMenu });
      copyTimerRef.current = setTimeout(
        () => setCopyState(null),
        PANEL_EXIT_MS,
      );
    }, COPIED_MS);
  }

  function requestDelete() {
    // Focus the trigger first, so it's where focus returns if cancelled.
    close({ restoreFocus: true });
    setConfirming(true);
  }

  function confirmDelete(): Promise<string | void> {
    // One transition for the action and what follows (e.g. leaving the
    // post's page), so they commit together: the action's re-render of a
    // deleted post's page (not found) is never shown on its own.
    return new Promise((resolve) => {
      startTransition(async () => {
        let result: DeletePostResult;
        try {
          // Also re-renders the current route, so the feed drops the post.
          result = await deletePost(postId);
        } catch {
          resolve("Couldn't delete the post. Try again.");
          return;
        }
        // Already deleted (e.g. in another tab): the same outcome, and
        // the response has re-rendered the page without it.
        if (!result.ok && result.error !== "notFound") {
          resolve(DELETE_ERRORS[result.error]);
          return;
        }
        announce("Post deleted.");
        onDeleted?.();
        resolve();
      });
    });
  }

  const CopyIcon =
    copyState === "copied" ? Check : copyState === "failed" ? AlertCircle : Link2;

  return (
    <div className={styles.wrapper} ref={wrapperRef} onBlur={onBlur}>
      <button
        ref={triggerRef}
        type="button"
        className={styles.more}
        aria-label={`More options for ${authorName}'s post`}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        onClick={onTriggerClick}
        onKeyDown={onTriggerKeyDown}
      >
        <MoreHorizontal size={18} aria-hidden="true" />
      </button>

      <div
        ref={panelRef}
        id={menuId}
        role="menu"
        aria-label="Post options"
        className={`${menu.panel} ${styles.panel} ${open ? menu.open : ""}`}
        onKeyDown={onPanelKeyDown}
      >
        <button
          type="button"
          role="menuitem"
          tabIndex={-1}
          className={menu.item}
          data-menu-item
          onClick={copyLink}
        >
          <CopyIcon className={menu.itemIcon} size={18} aria-hidden="true" />
          {copyState === "copied"
            ? "Link copied"
            : copyState === "failed"
              ? "Couldn't copy link"
              : "Copy link"}
        </button>
        {isOwn && (
          <button
            type="button"
            role="menuitem"
            tabIndex={-1}
            className={`${menu.item} ${menu.danger}`}
            data-menu-item
            onClick={requestDelete}
          >
            <Trash2 className={menu.itemIcon} size={18} aria-hidden="true" />
            Delete post
          </button>
        )}
      </div>

      {isOwn && (
        <ConfirmDialog
          open={confirming}
          title="Delete post?"
          description="This can't be undone. The post, its comments and its reactions will be removed."
          confirmLabel="Delete"
          pendingLabel="Deleting…"
          onConfirm={confirmDelete}
          onClose={() => setConfirming(false)}
        />
      )}
    </div>
  );
}
