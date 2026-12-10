"use client";

import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { LogIn } from "lucide-react";
import CommentForm from "@/components/post/CommentForm";
import CommentItem from "@/components/post/CommentItem";
import { announce } from "@/lib/announce";
import type { Comment } from "@/lib/comments";
import { loginPath, signupPath } from "@/lib/safe-redirect";
import type { UserSummary } from "@/lib/users";
import styles from "./CommentsSection.module.css";

type CommentsSectionProps = {
  postId: string;
  /** From the server, oldest first (at most 200). */
  comments: Comment[];
  /** The post's total comment count (post.counts.comments), from the same
   *  render as `comments`. */
  commentCount: number;
  /** The signed-in user, or null (then a log-in prompt replaces the form). */
  viewer: UserSummary | null;
};

/**
 * The comments on a post: heading with the count, the list (oldest first),
 * then the form. The add and delete actions re-render the page with fresh
 * comments; until that arrives, comments added or deleted here are merged
 * in by id, so nothing shows twice or comes back.
 */
export default function CommentsSection({
  postId,
  comments,
  commentCount,
  viewer,
}: CommentsSectionProps) {
  const headingId = useId();
  const sectionRef = useRef<HTMLElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const [added, setAdded] = useState<Comment[]>([]);
  const [removedIds, setRemovedIds] = useState<string[]>([]);
  const [newId, setNewId] = useState<string | null>(null);
  /** Set by a delete: focus the heading once the comment has gone. */
  const focusHeadingRef = useRef(false);

  const serverIds = new Set(comments.map((comment) => comment.id));
  const visible = [
    ...comments,
    ...added.filter((comment) => !serverIds.has(comment.id)),
  ].filter((comment) => !removedIds.includes(comment.id));
  // The total, not the list length (the list is capped), adjusted by what
  // was added or deleted here and isn't in the server render yet.
  const addedHere = added.filter(
    (comment) => !serverIds.has(comment.id) && !removedIds.includes(comment.id),
  ).length;
  const removedHere = comments.filter((comment) =>
    removedIds.includes(comment.id),
  ).length;
  const count = Math.max(0, commentCount + addedHere - removedHere);

  const commentsPath = `/post/${postId}#comments`;

  // Opened from a post's comment button (#comments): this section streams
  // in after the browser (or router) looked for the anchor, so scroll to it
  // once it's here.
  useEffect(() => {
    if (window.location.hash === "#comments") {
      sectionRef.current?.scrollIntoView({ block: "start" });
    }
  }, []);

  // Keep a just-added comment in view (it lands right above the form).
  useEffect(() => {
    if (!newId) return;
    document
      .getElementById(`comment-${newId}-name`)
      ?.closest("li")
      ?.scrollIntoView({ block: "nearest" });
  }, [newId]);

  // After a delete, continue from the heading: the comment and its button
  // are gone. Done after the commit, once the modal dialog has closed and
  // the rest of the page is no longer inert.
  useEffect(() => {
    if (!focusHeadingRef.current) return;
    focusHeadingRef.current = false;
    headingRef.current?.focus();
  }, [removedIds]);

  function onAdded(comment: Comment) {
    setAdded((current) => [...current, comment]);
    setNewId(comment.id);
  }

  function onDeleted(id: string) {
    setRemovedIds((current) => [...current, id]);
    announce("Comment deleted.");
    focusHeadingRef.current = true;
  }

  return (
    <section
      ref={sectionRef}
      id="comments"
      className={styles.section}
      aria-labelledby={headingId}
    >
      <h2 ref={headingRef} id={headingId} className={styles.heading} tabIndex={-1}>
        Comments
        {count > 0 && (
          <span className={styles.count}>
            <span className="visuallyHidden">, </span>
            {count.toLocaleString("en")}
          </span>
        )}
      </h2>

      {visible.length === 0 ? (
        <p className={styles.empty}>No comments yet. Start the conversation.</p>
      ) : (
        <ol className={styles.list}>
          {visible.map((comment) => (
            <CommentItem
              key={comment.id}
              comment={comment}
              isNew={comment.id === newId}
              onDeleted={() => onDeleted(comment.id)}
            />
          ))}
        </ol>
      )}

      {viewer ? (
        <CommentForm postId={postId} viewer={viewer} onAdded={onAdded} />
      ) : (
        <div className={styles.prompt}>
          <p className={styles.promptText}>Log in to join the conversation.</p>
          <div className={styles.promptActions}>
            <Link href={signupPath(commentsPath)} className={styles.secondary}>
              Sign up
            </Link>
            <Link href={loginPath(commentsPath)} className={styles.primary}>
              <LogIn size={18} aria-hidden="true" />
              Log in to comment
            </Link>
          </div>
        </div>
      )}
    </section>
  );
}
