"use server";

import { formString, type FieldErrors } from "@/lib/auth-validation";
import {
  validateProfile,
  type ProfileField,
} from "@/lib/profile-validation";
import { MINUTE } from "@/lib/time";
import { getCurrentUser } from "@/server/current-user";
import { rateLimit } from "@/server/rate-limit";
import {
  expireAfterFollow,
  expireAfterProfileEdit,
  findUserId,
  parseHandle,
  setFollow,
  updateUserProfile,
} from "@/server/users";

/** Follows and unfollows per user per minute. */
const FOLLOW_LIMIT = { limit: 60, windowMs: MINUTE };

/** Profile saves per user per minute. */
const PROFILE_LIMIT = { limit: 10, windowMs: MINUTE };

export type FollowError = "signedOut" | "notFound" | "self" | "rateLimited";

export type FollowResult = { ok: true } | { ok: false; error: FollowError };

/**
 * Follows (`true`) or unfollows (`false`) the user with this handle as the
 * signed-in user. Idempotent, so retries and double clicks are safe.
 * Handles are case-insensitive and may start with "@". A malformed `follow`
 * (only possible by bypassing the UI) throws.
 */
export async function setFollowing(
  handle: string,
  follow: boolean,
): Promise<FollowResult> {
  if (typeof follow !== "boolean") throw new TypeError("Expected a boolean");

  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "signedOut" };
  const target = parseHandle(handle);
  if (!target) return { ok: false, error: "notFound" };
  if (target === user.handle) return { ok: false, error: "self" };
  if (!rateLimit(`follow:${user.id}`, FOLLOW_LIMIT).ok) {
    return { ok: false, error: "rateLimited" };
  }

  const targetId = await findUserId(target);
  if (!targetId) return { ok: false, error: "notFound" };

  await setFollow(user.id, targetId, follow);
  expireAfterFollow(user.id);
  return { ok: true };
}

/* Shaped for useActionState: (prevState, formData) => Promise<State>. The
   form's fields are `name` and `bio`. */

export type UpdateProfileState = {
  /** What was submitted, for re-rendering the form; normalized once saved. */
  values?: { name: string; bio: string };
  fieldErrors?: FieldErrors<ProfileField>;
  /** Not tied to one field (signed out, too many attempts). */
  formError?: string;
  /** True when this submission was saved. */
  saved?: boolean;
};

/**
 * Updates the signed-in user's name (sign-up rules) and bio (up to 160
 * characters and 4 lines; see profile-validation.ts). The new values show
 * up for the user right away, on their profile and their posts, and for
 * everyone else shortly.
 */
export async function updateProfile(
  _prevState: UpdateProfileState,
  formData: FormData,
): Promise<UpdateProfileState> {
  const values = {
    name: formString(formData, "name"),
    bio: formString(formData, "bio"),
  };

  const user = await getCurrentUser();
  if (!user) return { values, formError: "Log in to edit your profile." };

  const result = validateProfile(values);
  if (!result.ok) return { values, fieldErrors: result.fieldErrors };

  // Counted after validation, so fixing a rejected form doesn't use up the limit.
  if (!rateLimit(`profile:${user.id}`, PROFILE_LIMIT).ok) {
    return { values, formError: "Too many changes. Try again in a minute." };
  }

  const { name, bio } = result.value;
  if (name !== user.name || bio !== user.bio) {
    await updateUserProfile(user.id, result.value);
    expireAfterProfileEdit(user.id, { nameChanged: name !== user.name });
  }
  return { values: result.value, saved: true };
}
