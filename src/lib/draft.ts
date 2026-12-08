/* ---------- Unsent composer text ----------
   Kept in sessionStorage so text survives a close that skipped the discard
   confirmation (browser Back, a rapid second Esc) or a reload, and is
   restored the next time the composer opens. Text only: images aren't kept. */

const DRAFT_KEY = "pulse:draft";

export function readDraft(): string {
  if (typeof window === "undefined") return "";
  try {
    return window.sessionStorage.getItem(DRAFT_KEY) ?? "";
  } catch {
    return "";
  }
}

export function saveDraft(text: string) {
  try {
    if (text.trim()) window.sessionStorage.setItem(DRAFT_KEY, text);
    else window.sessionStorage.removeItem(DRAFT_KEY);
  } catch {
    // Storage full or disabled: the draft just isn't kept.
  }
}

export function clearDraft() {
  try {
    window.sessionStorage.removeItem(DRAFT_KEY);
  } catch {
    // Nothing to clear.
  }
}
