/* ---------- Sign-up and log-in rules ----------
   Pure, so the server enforces them and the client can reuse them (input
   attributes, early hints). Input is untrusted: FormData values that aren't
   strings are treated as empty. */

export const NAME_MAX_LENGTH = 50;
export const HANDLE_MIN_LENGTH = 3;
export const HANDLE_MAX_LENGTH = 20;
export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 128;

/** Lowercase letters, digits and underscores (after lowercasing). */
export const HANDLE_PATTERN = /^[a-z0-9_]+$/;

/** Handles that would clash with routes or read as official accounts. */
const RESERVED_HANDLES = new Set([
  "about",
  "admin",
  "api",
  "create",
  "explore",
  "help",
  "home",
  "login",
  "logout",
  "me",
  "notifications",
  "post",
  "posts",
  "profile",
  "pulse",
  "saved",
  "search",
  "settings",
  "signin",
  "signup",
  "support",
  "tag",
  "u",
]);

export type SignUpField = "name" | "handle" | "password";
export type FieldErrors<F extends string> = Partial<Record<F, string>>;

/** A FormData value as a string; files and missing fields become "". */
export function formString(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

/** Handles are case-insensitive: trim, drop a leading "@", lowercase. */
export function normalizeHandle(raw: string): string {
  return raw.trim().replace(/^@/, "").toLowerCase();
}

/** Length in code points, so an emoji counts once. */
const length = (value: string) => [...value].length;

export function validateName(name: string): string | undefined {
  if (name === "") return "Enter your name.";
  if (length(name) > NAME_MAX_LENGTH) {
    return `Use ${NAME_MAX_LENGTH} characters or fewer.`;
  }
  // Control characters (newlines, tabs, etc.) have no place in a display name.
  if (/\p{Cc}/u.test(name)) return "Use letters, numbers and punctuation only.";
}

/** Expects a normalized handle (see normalizeHandle). */
export function validateHandle(handle: string): string | undefined {
  if (handle === "") return "Choose a handle.";
  if (
    handle.length < HANDLE_MIN_LENGTH ||
    handle.length > HANDLE_MAX_LENGTH
  ) {
    return `Use ${HANDLE_MIN_LENGTH} to ${HANDLE_MAX_LENGTH} characters.`;
  }
  if (!HANDLE_PATTERN.test(handle)) {
    return "Use only letters, numbers and underscores.";
  }
  if (RESERVED_HANDLES.has(handle)) return "This handle isn't available.";
}

export function validatePassword(password: string): string | undefined {
  if (password === "") return "Enter a password.";
  if (length(password) < PASSWORD_MIN_LENGTH) {
    return `Use at least ${PASSWORD_MIN_LENGTH} characters.`;
  }
  if (length(password) > PASSWORD_MAX_LENGTH) {
    return `Use ${PASSWORD_MAX_LENGTH} characters or fewer.`;
  }
}

export type SignUpInput = { name: string; handle: string; password: string };

export type SignUpValidation =
  | { ok: true; value: SignUpInput }
  | { ok: false; fieldErrors: FieldErrors<SignUpField> };

/** Normalizes (trims the name, normalizes the handle) and validates. The
 *  password is kept exactly as typed. */
export function validateSignUp(input: SignUpInput): SignUpValidation {
  const value = {
    name: input.name.trim(),
    handle: normalizeHandle(input.handle),
    password: input.password,
  };
  const fieldErrors: FieldErrors<SignUpField> = {};
  const name = validateName(value.name);
  const handle = validateHandle(value.handle);
  const password = validatePassword(value.password);
  if (name) fieldErrors.name = name;
  if (handle) fieldErrors.handle = handle;
  if (password) fieldErrors.password = password;
  return Object.keys(fieldErrors).length > 0
    ? { ok: false, fieldErrors }
    : { ok: true, value };
}
