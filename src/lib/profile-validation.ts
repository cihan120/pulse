import { validateName, type FieldErrors } from "@/lib/auth-validation";
import { countGraphemes } from "@/lib/post-length";

/* ---------- Profile editing rules ----------
   Pure, so the server enforces them and the client can reuse them (input
   attributes, counters). The name follows the sign-up rules. The bio is
   optional, up to 160 characters (graphemes) and 4 lines. */

export const BIO_MAX_LENGTH = 160;
/** Line breaks allowed in a bio (so at most 4 lines). */
export const BIO_MAX_LINE_BREAKS = 3;

export type ProfileField = "name" | "bio";

export type ProfileInput = { name: string; bio: string };

export type ProfileValidation =
  | { ok: true; value: ProfileInput }
  | { ok: false; fieldErrors: FieldErrors<ProfileField> };

/** Quick reject before normalizing and counting an oversized string. */
const MAX_BIO_CODE_UNITS = BIO_MAX_LENGTH * 20;

/**
 * A bio as it's stored: Unix line breaks (the Unicode line and paragraph
 * separators too, since they display as breaks), tabs as spaces, no
 * trailing spaces on a line, at most one blank line in a row, trimmed.
 */
export function normalizeBio(raw: string): string {
  return raw
    .replace(/\r\n?|[\u2028\u2029]/g, "\n")
    .replace(/\t/g, " ")
    .split("\n")
    .map((line) => line.trimEnd())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** Expects a normalized bio (see normalizeBio). */
export function validateBio(bio: string): string | undefined {
  if (countGraphemes(bio) > BIO_MAX_LENGTH) {
    return `Use ${BIO_MAX_LENGTH} characters or fewer.`;
  }
  if (bio.split("\n").length - 1 > BIO_MAX_LINE_BREAKS) {
    return `Use ${BIO_MAX_LINE_BREAKS + 1} lines or fewer.`;
  }
  // Line breaks are fine; other control characters aren't.
  if (/[^\P{Cc}\n]/u.test(bio)) return "Use letters, numbers and punctuation only.";
}

/** Normalizes (trims the name, normalizes the bio) and validates. */
export function validateProfile(input: ProfileInput): ProfileValidation {
  if (input.bio.length > MAX_BIO_CODE_UNITS) {
    return {
      ok: false,
      fieldErrors: { bio: `Use ${BIO_MAX_LENGTH} characters or fewer.` },
    };
  }
  const value = { name: input.name.trim(), bio: normalizeBio(input.bio) };
  const fieldErrors: FieldErrors<ProfileField> = {};
  const name = validateName(value.name);
  const bio = validateBio(value.bio);
  if (name) fieldErrors.name = name;
  if (bio) fieldErrors.bio = bio;
  return Object.keys(fieldErrors).length > 0
    ? { ok: false, fieldErrors }
    : { ok: true, value };
}
