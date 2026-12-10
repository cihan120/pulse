"use client";

import { useState } from "react";
import Link from "next/link";
import { Trash2 } from "lucide-react";
import Avatar from "@/components/ui/Avatar";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import RelativeTime from "@/components/ui/RelativeTime";
import type { Comment } from "@/lib/comments";
import { renderPostBody } from "@/lib/post-body";
import {
  deleteComment,
  type DeleteCommentResult,
} from "@/server/comment-actions";
import styles from "./CommentItem.module.css";

type DeleteError = Exclude<
  Extract<DeleteCommentResult, { ok: false }>["error"],
  "notFound"
>;

const DELETE_ERRORS: Record<DeleteError, string> = {
  signedOut: "You're signed out. Log in and try again.",
  forbidden: "You can only delete your own comments, or comments on your posts.",
  rateLimited: "You're deleting comments too fast. Wait a minute and try again.",
};

type CommentItemProps = {
  comment: Comment;
  /** Just added by the viewer: tint it once. */
  isNew?: boolean;
  /** Called once the comment is gone (deleted now, or already). */
  onDeleted: () => void;
};

export default function CommentItem({
  comment,
  isNew = false,
  onDeleted,
}: CommentItemProps) {
  const { id, author } = comment;
  const [confirming, setConfirming] = useState(false);
  const nameId = `comment-${id}-name`;
  const timeId = `comment-${id}-time`;
  const profileHref = `/u/${author.handle}`;

  async function confirmDelete(): Promise<string | void> {
    let result: DeleteCommentResult;
    try {
      result = await deleteComment(id);
    } catch {
      return "Couldn't delete the comment. Try again.";
    }
    // Already deleted (e.g. by the post's author): the same outcome.
    if (!result.ok && result.error !== "notFound") {
      return DELETE_ERRORS[result.error];
    }
    onDeleted();
  }

  return (
    <li className={styles.comment} data-new={isNew || undefined}>
      <article aria-labelledby={`${nameId} ${timeId}`} className={styles.inner}>
        <Link
          href={profileHref}
          className={styles.avatarLink}
          tabIndex={-1}
          aria-hidden="true"
        >
          <Avatar name={author.name} handle={author.handle} />
        </Link>

        <div className={styles.content}>
          <p className={styles.meta}>
            <Link href={profileHref} id={nameId} className={styles.name}>
              {author.name}
            </Link>
            <span className={styles.handle}>@{author.handle}</span>
            <span className={styles.dot} aria-hidden="true">
              ·
            </span>
            <span className={styles.time}>
              <RelativeTime id={timeId} dateTime={comment.createdAt} />
            </span>
          </p>
          <p className={styles.body}>{renderPostBody(comment.body, styles.link)}</p>
        </div>

        {comment.canDelete && (
          <>
            <button
              type="button"
              className={styles.delete}
              aria-label={`Delete comment by ${author.name}`}
              onClick={() => setConfirming(true)}
            >
              <Trash2 size={16} aria-hidden="true" />
            </button>
            <ConfirmDialog
              open={confirming}
              title="Delete comment?"
              description="This can't be undone."
              confirmLabel="Delete"
              pendingLabel="Deleting…"
              onConfirm={confirmDelete}
              onClose={() => setConfirming(false)}
            />
          </>
        )}
      </article>
    </li>
  );
}
