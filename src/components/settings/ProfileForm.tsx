"use client";

import {
  useActionState,
  useEffect,
  useId,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";
import Link from "next/link";
import { AlertCircle, CheckCircle2, Loader2, Lock } from "lucide-react";
import AuthField from "@/components/auth/AuthField";
import { announce } from "@/lib/announce";
import { NAME_MAX_LENGTH } from "@/lib/auth-validation";
import { countGraphemes } from "@/lib/post-length";
import {
  BIO_MAX_LENGTH,
  BIO_MAX_LINE_BREAKS,
  normalizeBio,
  validateBio,
} from "@/lib/profile-validation";
import { updateProfile, type UpdateProfileState } from "@/server/profile-actions";
import field from "@/components/auth/AuthField.module.css";
import styles from "./ProfileForm.module.css";

const initialState: UpdateProfileState = {};

/** The counter turns amber from here. */
const BIO_NEAR_LIMIT = BIO_MAX_LENGTH - 20;
const BIO_MAX_LINES = BIO_MAX_LINE_BREAKS + 1;

type BioLevel = "none" | "near" | "limit" | "over";

function bioLevel(count: number): BioLevel {
  if (count > BIO_MAX_LENGTH) return "over";
  if (count === BIO_MAX_LENGTH) return "limit";
  if (count >= BIO_NEAR_LIMIT) return "near";
  return "none";
}

function lineCount(bio: string) {
  return bio === "" ? 0 : bio.split("\n").length;
}

type ProfileFormProps = {
  handle: string;
  /** The saved name and bio. */
  name: string;
  bio: string;
};

/**
 * Edit your name and bio (useActionState, so it also works before
 * hydration). The bio is checked as you type, with a counter; the name is
 * checked on save, as at sign-up. Saving keeps you on the form and shows
 * what was stored.
 */
export default function ProfileForm({ handle, name: savedName, bio: savedBio }: ProfileFormProps) {
  const uid = useId();
  const bioId = `${uid}-bio`;
  const bioHintId = `${uid}-bio-hint`;
  const bioErrorId = `${uid}-bio-error`;

  const [state, formAction, pending] = useActionState(updateProfile, initialState);
  const [name, setName] = useState(savedName);
  const [bio, setBio] = useState(savedBio);
  /** What's stored, to tell whether there's anything to save. */
  const [saved, setSaved] = useState({ name: savedName, bio: savedBio });
  /** Fields edited since the last result (whose errors no longer apply). */
  const [edited, setEdited] = useState({ name: false, bio: false });

  // A result came back: show the values as the server has them (trimmed
  // and normalized once saved).
  const [lastState, setLastState] = useState(state);
  if (state !== lastState) {
    setLastState(state);
    setEdited({ name: false, bio: false });
    if (state.values) {
      setName(state.values.name);
      setBio(state.values.bio);
      if (state.saved) setSaved(state.values);
    }
  }

  const nameRef = useRef<HTMLInputElement>(null);
  const bioRef = useRef<HTMLTextAreaElement>(null);

  // After a rejected save, move focus to the first field to fix.
  useEffect(() => {
    if (state.fieldErrors?.name) nameRef.current?.focus();
    else if (state.fieldErrors?.bio) bioRef.current?.focus();
  }, [state]);

  const normalizedBio = normalizeBio(bio);
  const count = countGraphemes(normalizedBio);
  const level = bioLevel(count);
  const liveBioError = validateBio(normalizedBio);
  const bioError = liveBioError ?? (edited.bio ? undefined : state.fieldErrors?.bio);
  const nameError = edited.name ? undefined : state.fieldErrors?.name;

  const unchanged = name.trim() === saved.name && normalizedBio === saved.bio;
  const canSave = !unchanged && !liveBioError;
  const showSaved = Boolean(state.saved) && !edited.name && !edited.bio && !pending;

  // Set on submit, cleared when the result arrives: catches a second
  // submit before `pending` has rendered.
  const submittingRef = useRef(false);
  useEffect(() => {
    if (!pending) submittingRef.current = false;
  }, [pending, state]);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    if (!canSave || pending || submittingRef.current) {
      event.preventDefault();
      return;
    }
    submittingRef.current = true;
  }

  function onBioChange(event: ChangeEvent<HTMLTextAreaElement>) {
    const value = event.target.value;
    setBio(value);
    setEdited((current) => ({ ...current, bio: true }));

    // Announce threshold crossings only, never every keystroke.
    const before = normalizedBio;
    const after = normalizeBio(value);
    const nextCount = countGraphemes(after);
    const next = bioLevel(nextCount);
    if (next !== level) {
      if (next === "near" && level === "none") {
        announce(`${BIO_MAX_LENGTH - nextCount} characters left`);
      } else if (next === "limit") announce("Character limit reached");
      else if (next === "over") announce("Over the character limit");
    }
    if (lineCount(after) > BIO_MAX_LINES && lineCount(before) <= BIO_MAX_LINES) {
      announce(`Use ${BIO_MAX_LINES} lines or fewer.`);
    }
  }

  return (
    <form action={formAction} onSubmit={onSubmit} className={styles.form} noValidate>
      <div>
        <dl className={styles.handleField}>
          <dt className={field.label}>Handle</dt>
          <dd className={styles.readonly}>
            @{handle}
            <Lock size={16} aria-hidden="true" />
          </dd>
        </dl>
        <p className={`${field.hint} ${styles.handleHint}`}>
          Handles can&apos;t be changed.
        </p>
      </div>

      <AuthField
        ref={nameRef}
        label="Name"
        name="name"
        autoComplete="name"
        maxLength={NAME_MAX_LENGTH}
        value={name}
        onChange={(event) => {
          setName(event.target.value);
          setEdited((current) => ({ ...current, name: true }));
        }}
        error={nameError}
        required
      />

      <div className={field.field}>
        <label htmlFor={bioId} className={field.label}>
          Bio
        </label>
        <textarea
          ref={bioRef}
          id={bioId}
          name="bio"
          className={styles.textarea}
          rows={4}
          value={bio}
          placeholder="Tell people a little about yourself"
          aria-invalid={bioError ? true : undefined}
          aria-describedby={bioError ? `${bioHintId} ${bioErrorId}` : bioHintId}
          onChange={onBioChange}
        />
        <div className={styles.bioFooter}>
          <p id={bioHintId} className={field.hint}>
            Up to {BIO_MAX_LINES} lines.
          </p>
          <span className={styles.counter} data-level={level} aria-hidden="true">
            {count}/{BIO_MAX_LENGTH}
            {level === "over" && `, ${count - BIO_MAX_LENGTH} over`}
          </span>
        </div>
        {bioError && (
          <p id={bioErrorId} className={field.error}>
            <AlertCircle size={14} aria-hidden="true" />
            {bioError}
          </p>
        )}
      </div>

      <div role="alert" className={styles.alert}>
        {/* Hidden while saving, so each result is inserted (and announced)
            anew. */}
        {!pending && state.formError && (
          <p className={styles.alertMessage}>
            <AlertCircle size={16} aria-hidden="true" />
            {state.formError}
          </p>
        )}
      </div>

      <div className={styles.footer}>
        <p role="status" className={styles.status}>
          {showSaved && (
            <>
              <span className={styles.savedText}>
                <CheckCircle2 size={16} aria-hidden="true" />
                Changes saved.
              </span>
              <span aria-hidden="true">·</span>
              <Link href={`/u/${handle}`} className={styles.statusLink}>
                View profile
              </Link>
            </>
          )}
        </p>
        <button
          type="submit"
          className={styles.submit}
          aria-disabled={!canSave || undefined}
          aria-busy={pending || undefined}
        >
          {pending ? (
            <>
              <Loader2 className={styles.spinner} size={16} aria-hidden="true" />
              Saving…
            </>
          ) : (
            "Save"
          )}
        </button>
      </div>
    </form>
  );
}
