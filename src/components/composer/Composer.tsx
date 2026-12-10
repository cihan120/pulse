"use client";

import {
  useEffect,
  useId,
  useImperativeHandle,
  useRef,
  useState,
  type ChangeEvent,
  type ClipboardEvent,
  type FormEvent,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
  type Ref,
  type SyntheticEvent,
} from "react";
import { flushSync } from "react-dom";
import Link from "next/link";
import { AlertCircle, ArrowLeft, ImagePlus, Loader2, X } from "lucide-react";
import Avatar from "@/components/ui/Avatar";
import { announce } from "@/lib/announce";
import { clearDraft, readDraft, saveDraft } from "@/lib/draft";
import {
  checkImageFile,
  encodeImageForUpload,
  IMAGE_ALT_MAX_LENGTH,
  type ImageProblem,
} from "@/lib/post-image";
import { POST_MAX_LENGTH, postLength } from "@/lib/post-length";
import {
  validateNewPost,
  type NewPost,
  type NewPostError,
} from "@/lib/post-validation";
import type { Post } from "@/lib/posts";
import { loginPath } from "@/lib/safe-redirect";
import type { UserSummary } from "@/lib/users";
import { useHydrated } from "@/lib/use-hydrated";
import { createPost } from "@/server/post-actions";
import styles from "./Composer.module.css";

/* ---------- Constants and copy ---------- */

/** Counter ring shows from here; the remaining number from NEAR_LIMIT. */
const RING_FROM = 400;
const NEAR_LIMIT = 480;
/** Only show "Posting…" if saving takes longer than this. */
const PENDING_DELAY_MS = 150;

const RING_RADIUS = 8;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

const IMAGE_ERRORS: Record<ImageProblem, string> = {
  tooLarge: "This image is over 5 MB. Choose a smaller one.",
  unsupported:
    "This file type isn't supported. Choose a JPG, PNG, GIF, or WebP image.",
  unreadable: "We couldn't open this image. Try a different file.",
};

/** A rule the post broke (checked here and again on the server), or
 *  "generic" for anything unexpected (network, server error). */
type SubmitProblem = NewPostError | "generic";

const SUBMIT_ERRORS: Record<SubmitProblem, ReactNode> = {
  generic: "Couldn't publish your post. Try again.",
  // The text is kept as a session draft, so it's back on /create after.
  signedOut: (
    <>
      You&apos;re signed out.{" "}
      <Link href={loginPath("/create")} className={styles.alertLink}>
        Log in
      </Link>{" "}
      and try again.
    </>
  ),
  rateLimited: "You're posting too fast. Wait a minute and try again.",
  emptyBody: "Add some text to post.",
  bodyTooLong: `Your post is over the ${POST_MAX_LENGTH} character limit. Shorten it and try again.`,
  imageInvalid: "We couldn't use this image. Remove it and try a different one.",
  imageTooLarge:
    "This image is too large to post. Remove it and choose a smaller one.",
  altMissing: "Describe the image before posting.",
  altTooLong: `The image description is over ${IMAGE_ALT_MAX_LENGTH} characters. Shorten it and try again.`,
};

/* ---------- Helpers ---------- */

type CounterLevel = "hidden" | "ring" | "near" | "over";

function counterLevel(count: number): CounterLevel {
  if (count > POST_MAX_LENGTH) return "over";
  if (count >= NEAR_LIMIT) return "near";
  if (count >= RING_FROM) return "ring";
  return "hidden";
}

/** Thresholds that get a screen reader announcement when crossed. */
type LimitLevel = "none" | "near" | "limit" | "over";

function limitLevel(count: number): LimitLevel {
  if (count > POST_MAX_LENGTH) return "over";
  if (count === POST_MAX_LENGTH) return "limit";
  if (count >= NEAR_LIMIT) return "near";
  return "none";
}

function charactersLeft(count: number) {
  const left = POST_MAX_LENGTH - count;
  if (left < 0) {
    return `${-left} character${left === -1 ? "" : "s"} over the limit`;
  }
  return `${left} character${left === 1 ? "" : "s"} left`;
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

/* ---------- Composer ---------- */

export type ComposerHandle = {
  /** Focus the text field (caret at the end). */
  focus: () => void;
  /** Esc: closes the discard confirmation if open, otherwise like requestDismiss. */
  escape: () => void;
  /** Close request from outside (e.g. backdrop click): confirms if there's a draft. */
  requestDismiss: () => void;
};

type ComposerProps = {
  variant: "modal" | "page";
  /** The signed-in user, shown as the post's author. */
  author: UserSummary;
  /** Id for the title heading, so the shell can label itself with it. */
  titleId: string;
  /** Close the composer. Called once closing is confirmed (or the draft is clean). */
  onDismiss: () => void;
  /** Called after the post has been published, with the post as saved. */
  onPosted: (post: Post) => void;
  /** Restore unsent text from sessionStorage. Must be false while hydrating. */
  restoreDraft?: boolean;
  ref?: Ref<ComposerHandle>;
};

type AttachedImage = {
  /** Object URL of the picked file (preview only). */
  url: string;
  /** Clamped width/height ratio, known once the preview has loaded. */
  ratio: number | null;
};

export default function Composer({
  variant,
  author,
  titleId,
  onDismiss,
  onPosted,
  restoreDraft = false,
  ref,
}: ComposerProps) {
  const uid = useId();
  const textId = `${uid}-text`;
  const countHintId = `${uid}-count`;
  const kbdHintId = `${uid}-kbd`;
  const imageErrorId = `${uid}-image-error`;
  const altId = `${uid}-alt`;
  const altHelperId = `${uid}-alt-helper`;
  const altErrorId = `${uid}-alt-error`;
  const confirmId = `${uid}-confirm`;

  const formRef = useRef<HTMLFormElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const altRef = useRef<HTMLInputElement>(null);
  const attachRef = useRef<HTMLButtonElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const keepEditingRef = useRef<HTMLButtonElement>(null);
  /** Current object URL, so it can be revoked on unmount. */
  const imageUrlRef = useRef<string | null>(null);
  const pendingTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined,
  );
  /** Set synchronously on submit, so a second submit can't slip in before
   *  the pending state has rendered. */
  const submittingRef = useRef(false);

  const [text, setText] = useState(() => (restoreDraft ? readDraft() : ""));
  const [image, setImage] = useState<AttachedImage | null>(null);
  const [alt, setAlt] = useState("");
  const [altError, setAltError] = useState(false);
  const [imageError, setImageError] = useState<ImageProblem | null>(null);
  const [submitError, setSubmitError] = useState<SubmitProblem | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [pending, setPending] = useState(false);
  const [showPending, setShowPending] = useState(false);
  const [live, setLive] = useState({ text: "", count: 0 });

  const count = postLength(text);
  const lastLimitLevelRef = useRef<LimitLevel>(limitLevel(count));
  const level = counterLevel(count);
  const hasText = text.trim() !== "";
  const overLimit = count > POST_MAX_LENGTH;
  const canPost = hasText && !overLimit && !pending;
  const dirty = hasText || image !== null || alt.trim() !== "";

  // Shortcut hint: the server and hydration render say "Control"; the
  // client then corrects it on Apple devices.
  const hydrated = useHydrated();
  const isApple = hydrated && /Mac|iPhone|iPad|iPod/.test(navigator.userAgent);
  const kbdHint = `Press ${isApple ? "Command" : "Control"}+Enter to post`;

  function say(message: string) {
    setLive((current) => ({ text: message, count: current.count + 1 }));
  }

  // Size a restored draft (JS fallback only), and revoke the preview URL
  // when unmounted or hidden. Both shells remount the composer whenever it's
  // hidden (useResetOnHide), so the image state goes away together with
  // its URL and is never shown again with a revoked one.
  useEffect(() => {
    if (textareaRef.current) autoGrow(textareaRef.current);
    return () => {
      if (imageUrlRef.current) URL.revokeObjectURL(imageUrlRef.current);
    };
  }, []);

  // Warn before a reload or tab close would lose the draft.
  useEffect(() => {
    if (!dirty) return;
    function onBeforeUnload(event: BeforeUnloadEvent) {
      event.preventDefault();
    }
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [dirty]);

  /* ---------- Closing ---------- */

  function focusText() {
    const textarea = textareaRef.current;
    if (!textarea) return;
    textarea.focus();
    const end = textarea.value.length;
    textarea.setSelectionRange(end, end);
  }

  function requestDismiss() {
    if (pending || confirming) return;
    if (!dirty) {
      clearDraft();
      onDismiss();
      return;
    }
    flushSync(() => setConfirming(true));
    keepEditingRef.current?.focus();
  }

  function keepEditing() {
    flushSync(() => setConfirming(false));
    focusText();
  }

  function discard() {
    clearDraft();
    onDismiss();
  }

  useImperativeHandle(ref, () => ({
    // A focus request (e.g. header Create on /create) also closes an open
    // discard confirm bar: back to writing.
    focus() {
      if (confirming) keepEditing();
      else focusText();
    },
    escape() {
      if (pending) return;
      if (confirming) keepEditing();
      else requestDismiss();
    },
    requestDismiss,
  }));

  // Page variant: the back link goes through the same dirty check.
  function onBackLinkClick(event: MouseEvent<HTMLAnchorElement>) {
    if (pending || dirty) {
      event.preventDefault();
      requestDismiss();
      return;
    }
    clearDraft();
  }

  /* ---------- Text ---------- */

  function onTextChange(event: ChangeEvent<HTMLTextAreaElement>) {
    const value = event.target.value;
    setText(value);
    saveDraft(value);
    autoGrow(event.target);

    // Announce threshold crossings only, never every keystroke.
    const nextCount = postLength(value);
    const next = limitLevel(nextCount);
    if (next !== lastLimitLevelRef.current) {
      lastLimitLevelRef.current = next;
      if (next === "near") say(charactersLeft(nextCount));
      else if (next === "limit") say("Character limit reached");
      else if (next === "over") say("Over the character limit");
    }
  }

  /** Ctrl/Cmd+Enter posts. Returns true if the key was the shortcut. */
  function handleSubmitShortcut(event: KeyboardEvent<HTMLElement>) {
    if (event.key !== "Enter" || !(event.ctrlKey || event.metaKey)) {
      return false;
    }
    event.preventDefault();
    if (pending) return true;
    if (canPost) formRef.current?.requestSubmit();
    else if (overLimit) say("Your post is over the 500 character limit.");
    else say("Add some text to post.");
    return true;
  }

  /* ---------- Image ---------- */

  function attachFile(file: File) {
    const problem = checkImageFile(file);
    if (problem) {
      setImageError(problem);
      return;
    }
    if (imageUrlRef.current) URL.revokeObjectURL(imageUrlRef.current);
    const url = URL.createObjectURL(file);
    imageUrlRef.current = url;
    setImage({ url, ratio: null });
  }

  function onFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    // Clear so picking the same file again still fires change.
    event.target.value = "";
    if (file) attachFile(file);
  }

  // Nice-to-have: pasting an image file works like picking it.
  function onPaste(event: ClipboardEvent<HTMLTextAreaElement>) {
    if (image || pending) return;
    const file = Array.from(event.clipboardData.files).find((item) =>
      item.type.startsWith("image/"),
    );
    if (!file) return;
    event.preventDefault();
    attachFile(file);
  }

  function onPreviewLoad(event: SyntheticEvent<HTMLImageElement>) {
    const { naturalWidth, naturalHeight } = event.currentTarget;
    // Clamp between 4:5 and 2:1, as in the feed.
    const ratio =
      naturalWidth && naturalHeight
        ? Math.min(2, Math.max(0.8, naturalWidth / naturalHeight))
        : null;
    setImage((current) => current && { ...current, ratio });
    setImageError(null);
    say("Image added. Add a description.");
  }

  function onPreviewError() {
    if (imageUrlRef.current) URL.revokeObjectURL(imageUrlRef.current);
    imageUrlRef.current = null;
    setImage(null);
    setImageError("unreadable");
  }

  function removeImage() {
    if (imageUrlRef.current) URL.revokeObjectURL(imageUrlRef.current);
    imageUrlRef.current = null;
    flushSync(() => {
      setImage(null);
      setAlt("");
      setAltError(false);
    });
    attachRef.current?.focus();
    say("Image removed.");
  }

  function onAltKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (handleSubmitShortcut(event)) return;
    // Plain Enter would submit the form implicitly.
    if (event.key === "Enter") event.preventDefault();
  }

  /* ---------- Submit ---------- */

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canPost || submittingRef.current) return;
    if (image && !alt.trim()) {
      setAltError(true);
      altRef.current?.focus();
      return;
    }

    submittingRef.current = true;
    setSubmitError(null);
    setPending(true);
    pendingTimerRef.current = setTimeout(
      () => setShowPending(true),
      PENDING_DELAY_MS,
    );

    function fail(problem: SubmitProblem) {
      submittingRef.current = false;
      setSubmitError(problem);
      setPending(false);
      setShowPending(false);
      if (problem === "altMissing") setAltError(true);
    }

    try {
      const encoded = image ? await encodeImageForUpload(image.url) : null;
      const input: NewPost = {
        body: text,
        image: encoded && { ...encoded, alt },
      };
      // Same rules as the server, so problems (e.g. an image too large to
      // send) show up without a round trip.
      const checked = validateNewPost(input);
      if (!checked.ok) {
        fail(checked.error);
        return;
      }
      // Also re-renders the current route, so the feed has the new post.
      const result = await createPost(input);
      if (!result.ok) {
        fail(result.error);
        return;
      }
      clearDraft();
      announce("Post published.");
      // Stays pending: the shell closes the composer now.
      onPosted(result.post);
    } catch {
      fail("generic");
    } finally {
      clearTimeout(pendingTimerRef.current);
    }
  }

  /* ---------- Render ---------- */

  const Title = variant === "modal" ? "h2" : "h1";
  const ringProgress = Math.min(count / POST_MAX_LENGTH, 1);

  return (
    <form
      ref={formRef}
      className={`${styles.composer} ${styles[variant]}`}
      onSubmit={onSubmit}
      noValidate
    >
      <Title id={titleId} className={styles.title}>
        Create post
      </Title>

      {variant === "modal" ? (
        <button
          type="button"
          className={`${styles.iconButton} ${styles.dismiss}`}
          aria-label="Close"
          disabled={pending}
          onClick={requestDismiss}
        >
          <X size={20} aria-hidden="true" />
        </button>
      ) : (
        <Link
          href="/"
          className={`${styles.iconButton} ${styles.dismiss}`}
          aria-label="Back to home"
          aria-disabled={pending || undefined}
          onClick={onBackLinkClick}
        >
          <ArrowLeft size={20} aria-hidden="true" />
        </Link>
      )}

      <div className={styles.body}>
        <Avatar name={author.name} handle={author.handle} size="post" />
        <div className={styles.content}>
          <p className={styles.meta}>
            <span className={styles.name}>{author.name}</span>
            <span className={styles.handle}>@{author.handle}</span>
          </p>

          <label htmlFor={textId} className="visuallyHidden">
            Post text
          </label>
          <textarea
            ref={textareaRef}
            id={textId}
            className={styles.textarea}
            value={text}
            placeholder="What's on your mind?"
            rows={1}
            readOnly={pending}
            aria-invalid={overLimit || undefined}
            aria-describedby={`${countHintId} ${kbdHintId} ${imageErrorId}`}
            onChange={onTextChange}
            onKeyDown={handleSubmitShortcut}
            onPaste={onPaste}
          />

          <div id={imageErrorId} role="alert">
            {imageError && (
              <p className={styles.inlineError}>
                <AlertCircle size={16} aria-hidden="true" />
                {IMAGE_ERRORS[imageError]}
              </p>
            )}
          </div>

          {image && (
            <>
              <div
                className={styles.preview}
                style={{ aspectRatio: image.ratio ?? 16 / 9 }}
              >
                {/* A local object URL: shown as-is, next/image has nothing to optimize. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  className={styles.previewImage}
                  src={image.url}
                  alt={alt.trim() || "Attached image"}
                  onLoad={onPreviewLoad}
                  onError={onPreviewError}
                />
                <button
                  type="button"
                  className={styles.remove}
                  aria-label="Remove image"
                  disabled={pending}
                  onClick={removeImage}
                >
                  <X size={16} aria-hidden="true" />
                </button>
              </div>

              <div className={styles.altField}>
                <div className={styles.altLabelRow}>
                  <label htmlFor={altId} className={styles.altLabel}>
                    Image description
                  </label>
                  <span className={styles.altCount} aria-hidden="true">
                    {alt.length}/{IMAGE_ALT_MAX_LENGTH}
                  </span>
                </div>
                <input
                  ref={altRef}
                  id={altId}
                  type="text"
                  className={styles.altInput}
                  value={alt}
                  maxLength={IMAGE_ALT_MAX_LENGTH}
                  readOnly={pending}
                  aria-invalid={altError || undefined}
                  aria-describedby={`${altHelperId} ${altErrorId}`}
                  onChange={(event) => {
                    setAlt(event.target.value);
                    if (event.target.value.trim()) setAltError(false);
                  }}
                  onKeyDown={onAltKeyDown}
                />
                <p id={altErrorId} className={styles.fieldError}>
                  {altError && (
                    <>
                      <AlertCircle size={14} aria-hidden="true" />
                      Describe the image before posting.
                    </>
                  )}
                </p>
                <p id={altHelperId} className={styles.helper}>
                  Describe the image for people who can&apos;t see it.
                </p>
              </div>
            </>
          )}

          <span id={countHintId} className="visuallyHidden">
            {charactersLeft(count)}
          </span>
          <span id={kbdHintId} className="visuallyHidden">
            {kbdHint}
          </span>
          <p role="status" className="visuallyHidden">
            {live.text}
            {live.text && live.count % 2 === 1 ? " " : ""}
          </p>
        </div>
      </div>

      {confirming ? (
        <div
          role="group"
          aria-labelledby={confirmId}
          className={styles.confirm}
        >
          <p id={confirmId} className={styles.confirmQuestion}>
            Discard this post?
          </p>
          <button
            ref={keepEditingRef}
            type="button"
            className={styles.ghost}
            onClick={keepEditing}
          >
            Keep editing
          </button>
          <button
            type="button"
            className={`${styles.ghost} ${styles.discard}`}
            onClick={discard}
          >
            Discard
          </button>
        </div>
      ) : (
        <>
          <div className={styles.tools}>
            <button
              ref={attachRef}
              type="button"
              className={`${styles.iconButton} ${styles.attach}`}
              aria-label="Add image"
              title={image ? "One image per post" : "Add image"}
              disabled={pending || image !== null}
              onClick={() => fileInputRef.current?.click()}
            >
              <ImagePlus size={20} aria-hidden="true" />
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="visuallyHidden"
              tabIndex={-1}
              aria-hidden="true"
              onChange={onFileChange}
            />
            <span
              className={styles.counter}
              data-level={level}
              aria-hidden="true"
            >
              <svg
                className={styles.ring}
                width="20"
                height="20"
                viewBox="0 0 20 20"
              >
                <circle
                  className={styles.ringTrack}
                  cx="10"
                  cy="10"
                  r={RING_RADIUS}
                  fill="none"
                  strokeWidth="2.5"
                />
                <circle
                  className={styles.ringArc}
                  cx="10"
                  cy="10"
                  r={RING_RADIUS}
                  fill="none"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeDasharray={RING_CIRCUMFERENCE}
                  strokeDashoffset={RING_CIRCUMFERENCE * (1 - ringProgress)}
                />
              </svg>
              {(level === "near" || level === "over") && (
                <span className={styles.remaining}>
                  {POST_MAX_LENGTH - count}
                </span>
              )}
            </span>
          </div>

          <button
            type="button"
            className={`${styles.ghost} ${styles.cancel}`}
            disabled={pending}
            onClick={requestDismiss}
          >
            Cancel
          </button>

          <button
            type="submit"
            className={styles.submit}
            aria-disabled={!canPost || undefined}
            aria-busy={showPending || undefined}
            title={kbdHint}
          >
            {showPending ? (
              <>
                <Loader2 className={styles.spinner} size={16} aria-hidden="true" />
                Posting…
              </>
            ) : (
              "Post"
            )}
          </button>
        </>
      )}

      <div role="alert" className={styles.alert}>
        {submitError && (
          <p className={styles.alertMessage}>
            <AlertCircle size={16} aria-hidden="true" />
            {/* One flex item, so a message with a link wraps as text. */}
            <span>{SUBMIT_ERRORS[submitError]}</span>
          </p>
        )}
      </div>
    </form>
  );
}
