"use client";

import { useActionState, useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { AlertCircle, Loader2 } from "lucide-react";
import AuthField from "@/components/auth/AuthField";
import DemoLoginForm from "@/components/auth/DemoLoginForm";
import {
  HANDLE_MAX_LENGTH,
  HANDLE_MIN_LENGTH,
  NAME_MAX_LENGTH,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
} from "@/lib/auth-validation";
import { loginPath } from "@/lib/safe-redirect";
import {
  logInAsDemo,
  signUp,
  type LogInState,
  type SignUpState,
} from "@/server/auth-actions";
import styles from "./AuthForm.module.css";

const initialState: SignUpState = {};
const initialDemoState: LogInState = {};

/** Create an account (signed in right away), or skip it with the demo
 *  account. Plain form actions, so both also work before hydration. */
export default function SignupForm({ next }: { next: string }) {
  const [state, formAction, pending] = useActionState(signUp, initialState);
  const [demoState, demoAction, demoPending] = useActionState(
    logInAsDemo,
    initialDemoState,
  );
  const busy = pending || demoPending;
  // Controlled, so a rejected handle doesn't also cost the typed password
  // (the server never sends it back, and the form resets after a submit).
  const [password, setPassword] = useState("");

  const nameRef = useRef<HTMLInputElement>(null);
  const handleRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const errors = state.fieldErrors ?? {};

  // After a failed submit, move focus to the first field to fix.
  useEffect(() => {
    const fieldErrors = state.fieldErrors;
    if (fieldErrors?.name) nameRef.current?.focus();
    else if (fieldErrors?.handle) handleRef.current?.focus();
    else if (fieldErrors?.password) passwordRef.current?.focus();
  }, [state]);

  // Set on submit, cleared once nothing is pending (a result came back, or
  // a redirect finished). Catches a second submit in the same tick, before
  // `busy` has rendered.
  const submittingRef = useRef(false);
  useEffect(() => {
    if (!busy) submittingRef.current = false;
  }, [busy, state, demoState]);

  /** Submit guard for both forms: one request at a time. */
  function onSubmit(event: FormEvent<HTMLFormElement>) {
    if (busy || submittingRef.current) {
      event.preventDefault();
      return;
    }
    submittingRef.current = true;
  }

  return (
    <>
      <DemoLoginForm
        action={demoAction}
        next={next}
        pending={demoPending}
        busy={busy}
        error={demoState.formError}
        onSubmit={onSubmit}
      />

      <p className={styles.divider}>or</p>

      <form
        action={formAction}
        onSubmit={onSubmit}
        className={styles.form}
        noValidate
      >
        <input type="hidden" name="next" value={next} />
        <AuthField
          ref={nameRef}
          label="Name"
          name="name"
          autoComplete="name"
          maxLength={NAME_MAX_LENGTH}
          defaultValue={state.values?.name}
          error={errors.name}
          required
        />
        <AuthField
          ref={handleRef}
          label="Handle"
          name="handle"
          prefix="@"
          hint={`${HANDLE_MIN_LENGTH}–${HANDLE_MAX_LENGTH} characters: letters, numbers and underscores.`}
          autoComplete="username"
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          minLength={HANDLE_MIN_LENGTH}
          // +1 leaves room for a pasted leading "@", which is ignored.
          maxLength={HANDLE_MAX_LENGTH + 1}
          defaultValue={state.values?.handle}
          error={errors.handle}
          required
        />
        <AuthField
          ref={passwordRef}
          label="Password"
          name="password"
          type="password"
          hint={`At least ${PASSWORD_MIN_LENGTH} characters.`}
          autoComplete="new-password"
          minLength={PASSWORD_MIN_LENGTH}
          maxLength={PASSWORD_MAX_LENGTH}
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          error={errors.password}
          required
        />

        <div role="alert" className={styles.alert}>
          {/* Hidden while submitting, so each result is inserted (and
              announced) anew, and a stale error isn't re-read on submit. */}
          {!pending && state.formError && (
            <p className={styles.alertMessage}>
              <AlertCircle size={16} aria-hidden="true" />
              {state.formError}
            </p>
          )}
        </div>

        <button
          type="submit"
          className={styles.submit}
          aria-disabled={busy || undefined}
        >
          {pending ? (
            <>
              <Loader2 className={styles.spinner} size={18} aria-hidden="true" />
              Creating account…
            </>
          ) : (
            "Create account"
          )}
        </button>
      </form>

      <p className={styles.footer}>
        Already have an account?{" "}
        <Link className={styles.footerLink} href={loginPath(next)}>
          Log in
        </Link>
      </p>
    </>
  );
}
