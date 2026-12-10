import type { ReactNode } from "react";
import Link from "next/link";
import { hashtagPath, splitPostText } from "@/lib/post-tokens";

const TRAILING_PUNCTUATION = ".,!?;:)]}'\"";
const URL_DISPLAY_LENGTH = 30;

/** Splits sentence punctuation off a URL, keeping balanced ")" as in
 *  https://en.wikipedia.org/wiki/Foo_(bar). */
function splitTrailing(part: string): [url: string, trailing: string] {
  let end = part.length;
  while (end > 0 && TRAILING_PUNCTUATION.includes(part[end - 1])) {
    if (part[end - 1] === ")") {
      const head = part.slice(0, end);
      const opens = head.split("(").length - 1;
      const closes = head.split(")").length - 1;
      if (opens >= closes) break;
    }
    end--;
  }
  return [part.slice(0, end), part.slice(end)];
}

/**
 * Turns @mentions, #hashtags and URLs in plain text into links.
 * `linkClassName` is applied to every generated link.
 */
export function renderPostBody(body: string, linkClassName: string): ReactNode[] {
  // Odd indexes are the matched tokens (see post-tokens.ts).
  return splitPostText(body).flatMap((part, index): ReactNode[] => {
    if (index % 2 === 0) return part ? [part] : [];

    if (part.startsWith("@")) {
      const handle = part.slice(1);
      return [
        <Link key={index} href={`/u/${handle}`} className={linkClassName}>
          {part}
        </Link>,
      ];
    }

    if (part.startsWith("#")) {
      return [
        <Link key={index} href={hashtagPath(part)} className={linkClassName}>
          {part}
        </Link>,
      ];
    }

    // URL: keep sentence punctuation after it as plain text.
    const [url, trailing] = splitTrailing(part);
    const display = url.replace(/^https?:\/\//, "");
    // Nothing after the scheme (e.g. "https://..."): not a real link.
    if (!display) return [part];
    return [
      <a
        key={index}
        href={url}
        className={linkClassName}
        target="_blank"
        rel="noopener noreferrer"
        title={url}
      >
        {display.length > URL_DISPLAY_LENGTH
          ? `${display.slice(0, URL_DISPLAY_LENGTH)}…`
          : display}
      </a>,
      trailing,
    ].filter(Boolean);
  });
}
