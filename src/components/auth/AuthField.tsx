"use client";

import { useId, useState, type ComponentProps, type Ref } from "react";
import { AlertCircle, Eye, EyeOff } from "lucide-react";
import styles from "./AuthField.module.css";

type AuthFieldProps = Omit<ComponentProps<"input">, "type" | "id" | "ref"> & {
  label: string;
  /** Guidance under the field (e.g. the handle rules). An error takes its
   *  place, so the two never say the same thing twice. */
  hint?: string;
  /** Display-ready message; marks the field invalid when set. */
  error?: string;
  /** Text shown inside the field before the value (e.g. "@"). Decorative. */
  prefix?: string;
  /** "password" adds a show/hide toggle. */
  type?: "text" | "password";
  ref?: Ref<HTMLInputElement>;
};

/** Labeled text input with a hint and an inline error, both wired to the
 *  input through aria-describedby. */
export default function AuthField({
  label,
  hint,
  error,
  prefix,
  type = "text",
  ref,
  ...inputProps
}: AuthFieldProps) {
  const id = useId();
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const [revealed, setRevealed] = useState(false);
  const isPassword = type === "password";
  const showHint = Boolean(hint) && !error;

  return (
    <div className={styles.field}>
      <label htmlFor={id} className={styles.label}>
        {label}
      </label>
      <div className={styles.control}>
        {prefix && (
          <span className={styles.prefix} aria-hidden="true">
            {prefix}
          </span>
        )}
        <input
          {...inputProps}
          ref={ref}
          id={id}
          type={isPassword && !revealed ? "password" : "text"}
          className={[
            styles.input,
            prefix && styles.hasPrefix,
            isPassword && styles.hasToggle,
          ]
            .filter(Boolean)
            .join(" ")}
          aria-invalid={error ? true : undefined}
          aria-describedby={
            [error && errorId, showHint && hintId].filter(Boolean).join(" ") ||
            undefined
          }
        />
        {isPassword && (
          <button
            type="button"
            className={styles.toggle}
            aria-label="Show password"
            aria-pressed={revealed}
            aria-controls={id}
            title={revealed ? "Hide password" : "Show password"}
            onClick={() => setRevealed((value) => !value)}
          >
            {revealed ? (
              <EyeOff size={18} aria-hidden="true" />
            ) : (
              <Eye size={18} aria-hidden="true" />
            )}
          </button>
        )}
      </div>
      {error && (
        <p id={errorId} className={styles.error}>
          <AlertCircle size={14} aria-hidden="true" />
          {error}
        </p>
      )}
      {showHint && (
        <p id={hintId} className={styles.hint}>
          {hint}
        </p>
      )}
    </div>
  );
}
