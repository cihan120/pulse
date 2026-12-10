"use client";

import type { FormEvent } from "react";
import { AlertCircle, Loader2, Sparkles } from "lucide-react";
import { DEMO_HANDLE } from "@/lib/demo-account";
import styles from "./AuthForm.module.css";

type DemoLoginFormProps = {
  /** The logInAsDemo action from the parent's useActionState. */
  action: (formData: FormData) => void;
  next: string;
  /** This form is submitting. */
  pending: boolean;
  /** Any form on the page is submitting. */
  busy: boolean;
  error?: string;
  /** The parent's submit guard, shared with its other form. */
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
};

/** "Try the demo account": one click signs in as the seeded demo user.
 *  Its state lives in the parent, which also owns the other form, so
 *  neither can be submitted while the other is in flight. */
export default function DemoLoginForm({
  action,
  next,
  pending,
  busy,
  error,
  onSubmit,
}: DemoLoginFormProps) {
  return (
    <form action={action} onSubmit={onSubmit} className={styles.demo}>
      <input type="hidden" name="next" value={next} />
      <button
        type="submit"
        className={styles.demoButton}
        aria-disabled={busy || undefined}
      >
        {pending ? (
          <>
            <Loader2 className={styles.spinner} size={18} aria-hidden="true" />
            Signing in…
          </>
        ) : (
          <>
            <Sparkles size={18} aria-hidden="true" />
            Try the demo account
          </>
        )}
      </button>
      <p className={styles.demoNote}>
        No sign-up needed: you&apos;ll be signed in as @{DEMO_HANDLE}.
      </p>
      <div role="alert" className={styles.alert}>
        {/* Hidden while submitting, so each result is announced anew. */}
        {!pending && error && (
          <p className={styles.alertMessage}>
            <AlertCircle size={16} aria-hidden="true" />
            {error}
          </p>
        )}
      </div>
    </form>
  );
}
