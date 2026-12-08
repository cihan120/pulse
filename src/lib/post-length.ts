/** Maximum post length, in user-perceived characters (graphemes). */
export const POST_MAX_LENGTH = 500;

const segmenter =
  typeof Intl !== "undefined" && "Segmenter" in Intl
    ? new Intl.Segmenter(undefined, { granularity: "grapheme" })
    : null;

/**
 * Counts graphemes, so an emoji (even a multi-code-point one like a flag or
 * a family) counts as 1. Pure and environment-independent, so the server can
 * reuse it for validation.
 */
export function countGraphemes(text: string): number {
  if (!text) return 0;
  if (!segmenter) return Array.from(text).length;
  return Array.from(segmenter.segment(text)).length;
}

/** Length of a post body as validated: trimmed, then counted in graphemes. */
export function postLength(body: string): number {
  return countGraphemes(body.trim());
}
