/* ---------- Post text tokens ----------
   The one place that decides what counts as a @mention, a #hashtag or a URL
   in post text. Rendering (post-body.tsx) and hashtag indexing
   (extractHashtags, used when a post is saved) both split text with
   TOKEN_PATTERN, so a word is a tag page entry exactly when it renders as a
   tag link. Changing the rules here needs `npm run db:reindex-tags` to
   update the index for existing posts. */

/** Characters a hashtag is made of: letters, combining marks and digits in
 *  any script, and "_". */
const TAG_CHAR = String.raw`[\p{L}\p{M}\p{N}_]`;

/** Longest hashtag, without the "#". */
export const HASHTAG_MAX_LENGTH = 50;

/** A hashtag name (no "#"): 1–50 tag characters with at least one letter,
 *  so "#1" or "#2026" stay plain text. */
const TAG_NAME = String.raw`(?=${TAG_CHAR}*\p{L})${TAG_CHAR}{1,${HASHTAG_MAX_LENGTH}}(?!${TAG_CHAR})`;

// Mentions and hashtags must not start mid-word (emails, "issue#12",
// HTML entities like "&#39;"), and a mention longer than 30 chars isn't a
// mention at all. A URL wins over a "#" inside it (".../page#top"). One
// capture group, so split() interleaves text and tokens.
const TOKEN_PATTERN = new RegExp(
  String.raw`((?<![\w@])@\w{1,30}(?!\w)|(?<![\p{L}\p{M}\p{N}_&#])#${TAG_NAME}|https?:\/\/\S+)`,
  "u",
);

/** A normalized tag name. Lowercasing can lengthen a few letters (e.g.
 *  "İ"), so it allows twice the length. */
const NORMALIZED_TAG_PATTERN = new RegExp(
  String.raw`^(?=${TAG_CHAR}*\p{L})${TAG_CHAR}{1,${HASHTAG_MAX_LENGTH * 2}}$`,
  "u",
);

/**
 * Splits post text into plain text (even indexes) and tokens (odd indexes):
 * "@handle", "#tag" or a URL, distinguished by their first character.
 */
export function splitPostText(body: string): string[] {
  return body.split(TOKEN_PATTERN);
}

/** A hashtag's canonical form: Unicode NFC, lowercase, no "#". "#Café"
 *  and "#CAFÉ" are the same tag. */
export function normalizeHashtag(tag: string): string {
  return tag.replace(/^#/, "").normalize("NFC").toLowerCase();
}

/**
 * The tag name in a URL or query ("Design", "#design"), normalized, or null
 * if it isn't something a post could be tagged with.
 */
export function parseHashtag(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const tag = normalizeHashtag(raw.trim());
  return NORMALIZED_TAG_PATTERN.test(tag) ? tag : null;
}

/** The distinct hashtags in post text, normalized, in order of first use. */
export function extractHashtags(body: string): string[] {
  const tags = new Set<string>();
  splitPostText(body).forEach((part, index) => {
    if (index % 2 === 1 && part.startsWith("#")) tags.add(normalizeHashtag(part));
  });
  return [...tags];
}

/** Path of a tag's page. */
export function hashtagPath(tag: string): string {
  return `/tag/${encodeURIComponent(normalizeHashtag(tag))}`;
}
