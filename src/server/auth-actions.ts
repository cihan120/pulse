"use server";

import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { users } from "@/db/schema";
import {
  formString,
  normalizeHandle,
  PASSWORD_MAX_LENGTH,
  validateSignUp,
  type FieldErrors,
  type SignUpField,
} from "@/lib/auth-validation";
import { DEMO_HANDLE } from "@/lib/demo-account";
import { safeRedirectPath } from "@/lib/safe-redirect";
import { MINUTE } from "@/lib/time";
import {
  hashPassword,
  verifyDummyPassword,
  verifyPassword,
} from "@/server/auth/password";
import { createSession, invalidateSession } from "@/server/auth/session";
import { db } from "@/server/db";
import { clientIp, rateLimit, type RateLimitRule } from "@/server/rate-limit";

/* ---------- Auth Server Actions ----------
   Shaped for useActionState: (prevState, formData) => Promise<State>. On
   success they redirect (to the form's `next` field when it's a safe local
   path, otherwise home), so a returned state always means "show this".
   Values other than the password come back for re-rendering the form. */

export type SignUpState = {
  values?: { name: string; handle: string };
  fieldErrors?: FieldErrors<SignUpField>;
  /** Not tied to one field (e.g. too many attempts). */
  formError?: string;
};

export type LogInState = {
  values?: { handle: string };
  fieldErrors?: FieldErrors<"handle" | "password">;
  /** E.g. "Invalid handle or password." */
  formError?: string;
};

/** Login attempts (including the demo button), per IP. */
const LOGIN_LIMIT: RateLimitRule = { limit: 10, windowMs: 5 * MINUTE };
/** Password attempts against one handle, from any IP. */
const LOGIN_HANDLE_LIMIT: RateLimitRule = { limit: 20, windowMs: 15 * MINUTE };
/** New accounts, per IP. */
const SIGNUP_LIMIT: RateLimitRule = { limit: 5, windowMs: 60 * MINUTE };

const INVALID_CREDENTIALS = "Invalid handle or password.";

function tooManyAttempts(retryAfterMs: number) {
  const minutes = Math.max(1, Math.ceil(retryAfterMs / MINUTE));
  return `Too many attempts. Try again in ${minutes} minute${minutes === 1 ? "" : "s"}.`;
}

function nextPath(formData: FormData) {
  return safeRedirectPath(formString(formData, "next"));
}

/** True if `error` (or an error it wraps) is a UNIQUE constraint failure. */
function isUniqueViolation(error: unknown): boolean {
  for (let e = error; e instanceof Error; e = e.cause) {
    if (/UNIQUE constraint failed/i.test(e.message)) return true;
  }
  return false;
}

export async function signUp(
  _prevState: SignUpState,
  formData: FormData,
): Promise<SignUpState> {
  const raw = {
    name: formString(formData, "name"),
    handle: formString(formData, "handle"),
    password: formString(formData, "password"),
  };
  const values = { name: raw.name, handle: raw.handle };

  const result = validateSignUp(raw);
  if (!result.ok) return { values, fieldErrors: result.fieldErrors };
  const { name, handle, password } = result.value;

  const limited = rateLimit(`signup:${await clientIp()}`, SIGNUP_LIMIT);
  if (!limited.ok) {
    return { values, formError: tooManyAttempts(limited.retryAfterMs) };
  }

  const handleTaken = { values, fieldErrors: { handle: "This handle is taken." } };
  const [existing] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.handle, handle))
    .limit(1);
  if (existing) return handleTaken;

  let userId: string;
  try {
    const [user] = await db
      .insert(users)
      .values({ name, handle, passwordHash: await hashPassword(password) })
      .returning({ id: users.id });
    userId = user.id;
  } catch (error) {
    // Someone took the handle between the check and the insert.
    if (isUniqueViolation(error)) return handleTaken;
    throw error;
  }

  await createSession(userId);
  redirect(nextPath(formData));
}

export async function logIn(
  _prevState: LogInState,
  formData: FormData,
): Promise<LogInState> {
  const handle = normalizeHandle(formString(formData, "handle"));
  const password = formString(formData, "password");
  const values = { handle: formString(formData, "handle").trim() };

  const fieldErrors: LogInState["fieldErrors"] = {};
  if (!handle) fieldErrors.handle = "Enter your handle.";
  if (!password) fieldErrors.password = "Enter your password.";
  if (fieldErrors.handle || fieldErrors.password) return { values, fieldErrors };

  // Per IP, plus per handle: the IP comes from X-Forwarded-For, which can be
  // spoofed, so guesses against a single account are capped separately.
  const limited = rateLimit(`login:${await clientIp()}`, LOGIN_LIMIT);
  const handleLimited = limited.ok
    ? rateLimit(`login-handle:${handle}`, LOGIN_HANDLE_LIMIT)
    : limited;
  if (!handleLimited.ok) {
    return { values, formError: tooManyAttempts(handleLimited.retryAfterMs) };
  }

  // No account can have a longer password, so skip the hashing.
  if (password.length > PASSWORD_MAX_LENGTH * 2) {
    return { values, formError: INVALID_CREDENTIALS };
  }

  const [user] = await db
    .select({ id: users.id, passwordHash: users.passwordHash })
    .from(users)
    .where(eq(users.handle, handle))
    .limit(1);

  // Unknown handles still pay for a hash, so timing doesn't reveal which
  // handles exist; the message is the same either way.
  const valid = user?.passwordHash
    ? await verifyPassword(password, user.passwordHash)
    : await verifyDummyPassword(password);
  if (!user || !valid) return { values, formError: INVALID_CREDENTIALS };

  await createSession(user.id);
  redirect(nextPath(formData));
}

/** Signs in as the seeded demo account, for visitors who just want a look.
 *  Reads only the optional `next` field. */
export async function logInAsDemo(
  _prevState: LogInState,
  formData: FormData,
): Promise<LogInState> {
  const limited = rateLimit(`login:${await clientIp()}`, LOGIN_LIMIT);
  if (!limited.ok) return { formError: tooManyAttempts(limited.retryAfterMs) };

  const [user] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.handle, DEMO_HANDLE))
    .limit(1);
  if (!user) return { formError: "The demo account isn't available right now." };

  await createSession(user.id);
  redirect(nextPath(formData));
}

/** Ends the session and goes home. Use as a form action. */
export async function logOut(): Promise<void> {
  await invalidateSession();
  redirect("/");
}
