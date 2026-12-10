"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
  type MouseEvent,
  type PointerEvent,
  type SyntheticEvent,
} from "react";
import { AlertCircle, Loader2 } from "lucide-react";
import styles from "./ConfirmDialog.module.css";

type ConfirmDialogProps = {
  open: boolean;
  title: string;
  description: string;
  /** Label of the destructive button, e.g. "Delete". */
  confirmLabel: string;
  /** Shown on that button while onConfirm runs, e.g. "Deleting…". */
  pendingLabel: string;
  /**
   * Runs the action. Resolve with a message to show it in the dialog (and
   * let the user try again); resolve with nothing on success, after which
   * the caller closes or unmounts the dialog.
   */
  onConfirm: () => Promise<string | void>;
  /** Called when the user cancels (button, Escape or backdrop). */
  onClose: () => void;
};

const GENERIC_ERROR = "Something went wrong. Try again.";

/**
 * Confirmation for a destructive action in a native modal <dialog>: focus
 * starts on Cancel, Escape and backdrop clicks cancel, and focus returns to
 * the element that opened it.
 */
export default function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  pendingLabel,
  onConfirm,
  onClose,
}: ConfirmDialogProps) {
  const uid = useId();
  const titleId = `${uid}-title`;
  const descriptionId = `${uid}-description`;
  const dialogRef = useRef<HTMLDialogElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  /** A click only counts as a backdrop click if it also started there. */
  const pressedBackdropRef = useRef(false);

  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Every open starts fresh (state adjusted during render, not in an effect).
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setPending(false);
      setError(null);
    }
  }

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
      // The safe choice first: Enter or Space on open doesn't delete.
      cancelRef.current?.focus();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  function cancel() {
    if (pending) return;
    // Focus returns natively to the element that was focused before.
    dialogRef.current?.close();
  }

  async function confirm() {
    if (pending) return;
    setPending(true);
    setError(null);
    try {
      const message = await onConfirm();
      if (message) {
        setError(message);
        setPending(false);
      }
    } catch {
      setError(GENERIC_ERROR);
      setPending(false);
    }
  }

  // Escape: blocked while the action runs.
  function onCancel(event: SyntheticEvent<HTMLDialogElement>) {
    if (pending) event.preventDefault();
  }

  // Closed by Escape, Cancel or the backdrop (not by the `open` prop).
  function onDialogClose() {
    if (open) onClose();
  }

  function onPointerDown(event: PointerEvent<HTMLDialogElement>) {
    pressedBackdropRef.current = event.target === event.currentTarget;
  }

  function onClick(event: MouseEvent<HTMLDialogElement>) {
    // The content fills the dialog, so only backdrop clicks target it.
    if (event.target === event.currentTarget && pressedBackdropRef.current) {
      cancel();
    }
  }

  return (
    <dialog
      ref={dialogRef}
      className={styles.dialog}
      role="alertdialog"
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      onCancel={onCancel}
      onClose={onDialogClose}
      onPointerDown={onPointerDown}
      onClick={onClick}
    >
      <div className={styles.content}>
        <h2 id={titleId} className={styles.title}>
          {title}
        </h2>
        <p id={descriptionId} className={styles.description}>
          {description}
        </p>

        <div role="alert" className={styles.alert}>
          {error && (
            <p className={styles.error}>
              <AlertCircle size={16} aria-hidden="true" />
              {error}
            </p>
          )}
        </div>

        <div className={styles.buttons}>
          <button
            ref={cancelRef}
            type="button"
            className={styles.cancel}
            aria-disabled={pending || undefined}
            onClick={cancel}
          >
            Cancel
          </button>
          <button
            type="button"
            className={styles.confirm}
            aria-disabled={pending || undefined}
            aria-busy={pending || undefined}
            onClick={confirm}
          >
            {pending && (
              <Loader2 className={styles.spinner} size={16} aria-hidden="true" />
            )}
            {pending ? pendingLabel : confirmLabel}
          </button>
        </div>
      </div>
    </dialog>
  );
}
