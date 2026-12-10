"use client";

import { useActionState, useEffect, useRef, type FormEvent } from "react";
import Link from "next/link";
import { AlertCircle, Loader2 } from "lucide-react";
import AuthField from "@/components/auth/AuthField";
import DemoLoginForm from "@/components/auth/DemoLoginForm";
import { HANDLE_MAX_LENGTH } from "@/lib/auth-validation";
import { signupPath } from "@/lib/safe-redirect";
import { logIn, logInAsDemo, type LogInState } from "@/server/auth-actions";
import styles from "./AuthForm.module.css";

const initialState: LogInState = {};

/** Log in with a handle and password, or with the demo account. Both are
 *  plain form actions, so they also work before hydration. */
export default function LoginForm({ next }: { next: string }) {
  const [state, formAction, pending] = useActionState(logIn, initialState);
  const [demoState, demoAction, demoPending] = useActionState(
    logInAsDemo,
    initialState,
  );
  const busy = pending || demoPending;

  const handleRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const errors = state.fieldErrors ?? {};

  // After a failed submit, move focus to the field to fix. Wrong
  // credentials land on the (now cleared) password field.
  useEffect(() => {
    if (state.fieldErrors?.handle) handleRef.current?.focus();
    else if (state.fieldErrors?.password || state.formError) {
      passwordRef.current?.focus();
    }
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
          ref={handleRef}
          label="Handle"
          name="handle"
          prefix="@"
          autoComplete="username"
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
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
          autoComplete="current-password"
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
              Logging in…
            </>
          ) : (
            "Log in"
          )}
        </button>
      </form>

      <p className={styles.footer}>
        New to Pulse?{" "}
        <Link className={styles.footerLink} href={signupPath(next)}>
          Create an account
        </Link>
      </p>
    </>
  );
}
