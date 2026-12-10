"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import Link from "next/link";
import { AlertCircle, Loader2 } from "lucide-react";
import Avatar from "@/components/ui/Avatar";
import CharacterCounter, {
  charactersLeft,
  limitLevel,
  type LimitLevel,
} from "@/components/ui/CharacterCounter";
import { announce } from "@/lib/announce";
import type { Comment } from "@/lib/comments";
import {
  COMMENT_MAX_LENGTH,
  validateNewComment,
} from "@/lib/comment-validation";
import { postLength } from "@/lib/post-length";
import { loginPath } from "@/lib/safe-redirect";
import type { UserSummary } from "@/lib/users";
import { useHydrated } from "@/lib/use-hydrated";
import { addComment, type AddCommentResult } from "@/server/comment-actions";
import styles from "./CommentForm.module.css";

/** Only show "Posting…" if saving takes longer than this. */
const PENDING_DELAY_MS = 150;

/** A rule the comment broke (checked here and again on the server), or
 *  "generic" for anything unexpected (network, server error). */
type SubmitProblem = Extract<AddCommentResult, { ok: false }>["error"] | "generic";

function submitError(problem: SubmitProblem, postId: string): ReactNode {
  switch (problem) {
    case "signedOut":
      return (
        <>
          You&apos;re signed out.{" "}
          <Link
            href={loginPath(`/post/${postId}#comments`)}
            className={styles.alertLink}
          >
            Log in
          </Link>{" "}
          and try again.
        </>
      );
    case "notFound":
      return "This post has been deleted, so it can't take new comments.";
    case "rateLimited":
      return "You're commenting too fast. Wait a minute and try again.";
    case "emptyBody":
      return "Write something before posting your comment.";
    case "bodyTooLong":
      return `Your comment is over the ${COMMENT_MAX_LENGTH} character limit. Shorten it and try again.`;
    case "generic":
      return "Couldn't post your comment. Try again.";
  }
}

function supportsFieldSizing() {
  return typeof CSS !== "undefined" && CSS.supports("field-sizing", "content");
}

/** Fallback auto-grow where `field-sizing: content` isn't supported. */
function autoGrow(textarea: HTMLTextAreaElement) {
  if (supportsFieldSizing()) return;
  textarea.style.height = "auto";
  textarea.style.height = `${textarea.scrollHeight}px`;
}

type CommentFormProps = {
  postId: string;
  /** The signed-in user, shown beside the field. */
  viewer: UserSummary;
  /** Called with the saved comment once it's been added. */
  onAdded: (comment: Comment) => void;
};

export default function CommentForm({ postId, viewer, onAdded }: CommentFormProps) {
  const uid = useId();
  const textId = `${uid}-text`;
  const countHintId = `${uid}-count`;
  const kbdHintId = `${uid}-kbd`;
  const errorId = `${uid}-error`;

  const formRef = useRef<HTMLFormElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const pendingTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined,
  );
  /** Set synchronously on submit, so a second submit can't slip in before
   *  the pending state has rendered. */
  const submittingRef = useRef(false);

  const [text, setText] = useState("");
  const [error, setError] = useState<SubmitProblem | null>(null);
  const [pending, setPending] = useState(false);
  const [showPending, setShowPending] = useState(false);

  const count = postLength(text);
  const lastLimitLevelRef = useRef<LimitLevel>("none");
  const overLimit = count > COMMENT_MAX_LENGTH;
  const canSubmit = text.trim() !== "" && !overLimit && !pending;
  const fieldInvalid =
    overLimit || error === "emptyBody" || error === "bodyTooLong";

  // Shortcut hint: the server and hydration render say "Control"; the
  // client then corrects it on Apple devices.
  const hydrated = useHydrated();
  const isApple = hydrated && /Mac|iPhone|iPad|iPod/.test(navigator.userAgent);
  const kbdHint = `Press ${isApple ? "Command" : "Control"}+Enter to comment`;

  useEffect(() => () => clearTimeout(pendingTimerRef.current), []);

  function onTextChange(event: ChangeEvent<HTMLTextAreaElement>) {
    const value = event.target.value;
    setText(value);
    setError(null);
    autoGrow(event.target);

    // Announce threshold crossings only, never every keystroke.
    const nextCount = postLength(value);
    const next = limitLevel(nextCount);
    if (next !== lastLimitLevelRef.current) {
      lastLimitLevelRef.current = next;
      if (next === "near") announce(charactersLeft(nextCount));
      else if (next === "limit") announce("Character limit reached");
      else if (next === "over") announce("Over the character limit");
    }
  }

  /** Ctrl/Cmd+Enter submits. */
  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key !== "Enter" || !(event.ctrlKey || event.metaKey)) return;
    event.preventDefault();
    formRef.current?.requestSubmit();
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submittingRef.current) return;

    // Same rules as the server, so problems show without a round trip.
    const checked = validateNewComment(text);
    if (!checked.ok) {
      setError(checked.error);
      textareaRef.current?.focus();
      return;
    }

    submittingRef.current = true;
    setError(null);
    setPending(true);
    pendingTimerRef.current = setTimeout(
      () => setShowPending(true),
      PENDING_DELAY_MS,
    );

    let result: AddCommentResult | null;
    try {
      result = await addComment(postId, checked.value);
    } catch {
      result = null;
    }

    clearTimeout(pendingTimerRef.current);
    submittingRef.current = false;
    setPending(false);
    setShowPending(false);

    if (!result?.ok) {
      setError(result?.error ?? "generic");
      return;
    }
    setText("");
    lastLimitLevelRef.current = "none";
    const textarea = textareaRef.current;
    if (textarea && !supportsFieldSizing()) textarea.style.height = "";
    announce("Comment added.");
    onAdded(result.comment);
  }

  return (
    <form
      ref={formRef}
      className={styles.form}
      onSubmit={onSubmit}
      noValidate
      aria-label="Add a comment"
    >
      <Avatar name={viewer.name} handle={viewer.handle} />

      <div className={styles.field}>
        <label htmlFor={textId} className="visuallyHidden">
          Write a comment
        </label>
        <textarea
          ref={textareaRef}
          id={textId}
          className={styles.textarea}
          value={text}
          placeholder="Write a comment…"
          rows={2}
          readOnly={pending}
          aria-invalid={fieldInvalid || undefined}
          aria-describedby={`${errorId} ${countHintId} ${kbdHintId}`}
          onChange={onTextChange}
          onKeyDown={onKeyDown}
        />

        <div id={errorId} role="alert">
          {error && (
            <p className={styles.error}>
              <AlertCircle size={16} aria-hidden="true" />
              {/* One flex item, so a message with a link wraps as text. */}
              <span>{submitError(error, postId)}</span>
            </p>
          )}
        </div>

        <div className={styles.footer}>
          <CharacterCounter count={count} />
          <button
            type="submit"
            className={styles.submit}
            aria-disabled={!canSubmit || undefined}
            aria-busy={showPending || undefined}
            title={kbdHint}
          >
            {showPending ? (
              <>
                <Loader2 className={styles.spinner} size={16} aria-hidden="true" />
                Posting…
              </>
            ) : (
              "Comment"
            )}
          </button>
        </div>

        <span id={countHintId} className="visuallyHidden">
          {charactersLeft(count)}
        </span>
        <span id={kbdHintId} className="visuallyHidden">
          {kbdHint}
        </span>
      </div>
    </form>
  );
}
