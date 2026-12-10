import {
  ALLOWED_IMAGE_TYPES,
  IMAGE_ALT_MAX_LENGTH,
  MAX_IMAGE_DATA_URL_LENGTH,
} from "@/lib/post-image";
import { POST_MAX_LENGTH, postLength } from "@/lib/post-length";

/* ---------- New post validation ----------
   Pure, so the server enforces it and the client can reuse it. Input is
   untrusted: anything with the wrong shape is rejected, never coerced. */

export type NewPostImage = {
  /** data:image/(webp|jpeg|png|gif|avif);base64,… */
  src: string;
  alt: string;
  width: number;
  height: number;
};

export type NewPost = { body: string; image?: NewPostImage | null };

export type NewPostError =
  | "signedOut"
  | "rateLimited"
  | "emptyBody"
  | "bodyTooLong"
  | "imageInvalid"
  | "imageTooLarge"
  | "altMissing"
  | "altTooLong";

export type NewPostValidation =
  | { ok: true; value: { body: string; image: NewPostImage | null } }
  | { ok: false; error: NewPostError };

/** Largest width or height accepted (the client encodes at most 1280px). */
const MAX_IMAGE_DIMENSION = 4096;

/** Quick reject before counting graphemes in an oversized string. */
const MAX_BODY_CODE_UNITS = POST_MAX_LENGTH * 20;

const DATA_URL = /^data:(image\/[a-z]+);base64,([A-Za-z0-9+/]+={0,2})$/;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

const isDimension = (value: unknown): value is number =>
  Number.isInteger(value) &&
  (value as number) > 0 &&
  (value as number) <= MAX_IMAGE_DIMENSION;

const ascii = (bytes: Uint8Array, start: number, end: number) =>
  String.fromCharCode(...bytes.subarray(start, end));

/** File signatures, so the data matches the type it claims to be. */
const SIGNATURES: Record<string, (bytes: Uint8Array) => boolean> = {
  "image/png": (b) =>
    b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47,
  "image/jpeg": (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  "image/gif": (b) => ascii(b, 0, 4) === "GIF8",
  "image/webp": (b) => ascii(b, 0, 4) === "RIFF" && ascii(b, 8, 12) === "WEBP",
  "image/avif": (b) =>
    ascii(b, 4, 8) === "ftyp" && ["avif", "avis"].includes(ascii(b, 8, 12)),
};

function isImageDataUrl(src: string): boolean {
  const match = DATA_URL.exec(src);
  if (!match) return false;
  const [, type, data] = match;
  if (!ALLOWED_IMAGE_TYPES.has(type) || data.length % 4 !== 0) return false;
  // The first 16 base64 characters decode to the first 12 bytes.
  const head = Uint8Array.from(atob(data.slice(0, 16)), (char) =>
    char.charCodeAt(0),
  );
  return SIGNATURES[type]?.(head) ?? false;
}

function validateImage(
  image: unknown,
): { ok: true; value: NewPostImage } | { ok: false; error: NewPostError } {
  if (!isRecord(image)) return { ok: false, error: "imageInvalid" };
  const { src, alt, width, height } = image;
  if (typeof src !== "string") return { ok: false, error: "imageInvalid" };
  if (src.length > MAX_IMAGE_DATA_URL_LENGTH) {
    return { ok: false, error: "imageTooLarge" };
  }
  if (!isImageDataUrl(src) || !isDimension(width) || !isDimension(height)) {
    return { ok: false, error: "imageInvalid" };
  }
  if (typeof alt !== "string" || alt.trim() === "") {
    return { ok: false, error: "altMissing" };
  }
  const trimmedAlt = alt.trim();
  if (trimmedAlt.length > IMAGE_ALT_MAX_LENGTH) {
    return { ok: false, error: "altTooLong" };
  }
  return { ok: true, value: { src, alt: trimmedAlt, width, height } };
}

/** Checks a new post and returns it normalized (body and alt trimmed). */
export function validateNewPost(input: unknown): NewPostValidation {
  if (!isRecord(input) || typeof input.body !== "string") {
    return { ok: false, error: "emptyBody" };
  }
  if (input.body.length > MAX_BODY_CODE_UNITS) {
    return { ok: false, error: "bodyTooLong" };
  }
  const body = input.body.trim();
  const length = postLength(body);
  if (length === 0) return { ok: false, error: "emptyBody" };
  if (length > POST_MAX_LENGTH) return { ok: false, error: "bodyTooLong" };

  if (input.image === undefined || input.image === null) {
    return { ok: true, value: { body, image: null } };
  }
  const image = validateImage(input.image);
  if (!image.ok) return image;
  return { ok: true, value: { body, image: image.value } };
}
