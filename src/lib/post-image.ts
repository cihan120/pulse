/* ---------- Image attachments ---------- */

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

export const ALLOWED_IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/gif",
  "image/webp",
  "image/avif",
]);

/** Longest image description, in UTF-16 code units (as the input's maxLength). */
export const IMAGE_ALT_MAX_LENGTH = 250;

/** Largest data URL the server accepts for an attached image (about 1.1 MB
 *  of image data). Encoded images are far smaller in practice. */
export const MAX_IMAGE_DATA_URL_LENGTH = 1.5 * 1024 * 1024;

/** Longest edge of a stored image, in pixels. */
const MAX_EDGE = 1280;
const QUALITY = 0.8;

export type ImageProblem = "tooLarge" | "unsupported" | "unreadable";

/** Checks type and size before trying to load the file. */
export function checkImageFile(file: File): ImageProblem | null {
  // HEIC and friends are "unsupported": most browsers can't decode them.
  if (!ALLOWED_IMAGE_TYPES.has(file.type)) return "unsupported";
  if (file.size > MAX_IMAGE_BYTES) return "tooLarge";
  return null;
}

/**
 * Re-encodes an image for upload: longest edge at most 1280px, WebP at
 * quality 0.8 (JPEG where the browser can't encode WebP). Returns a data URL.
 * Animated GIFs keep only their first frame.
 */
export async function encodeImageForUpload(
  src: string,
): Promise<{ src: string; width: number; height: number }> {
  const image = new Image();
  image.src = src;
  await image.decode();

  const { naturalWidth, naturalHeight } = image;
  if (!naturalWidth || !naturalHeight) throw new Error("Image has no size");
  const scale = Math.min(1, MAX_EDGE / Math.max(naturalWidth, naturalHeight));
  const width = Math.max(1, Math.round(naturalWidth * scale));
  const height = Math.max(1, Math.round(naturalHeight * scale));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas unavailable");
  context.imageSmoothingQuality = "high";
  context.drawImage(image, 0, 0, width, height);

  let dataUrl = canvas.toDataURL("image/webp", QUALITY);
  // Browsers that can't encode WebP silently return PNG instead.
  if (!dataUrl.startsWith("data:image/webp")) {
    // JPEG has no alpha: put transparent areas on white, not black.
    context.globalCompositeOperation = "destination-over";
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, width, height);
    dataUrl = canvas.toDataURL("image/jpeg", QUALITY);
  }
  return { src: dataUrl, width, height };
}
