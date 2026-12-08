"use client";

/**
 * Renders a blocking inline <script> that runs during HTML parsing.
 * On the client the type flips to text/plain so React doesn't warn about
 * rendering a script tag; suppressHydrationWarning covers that mismatch.
 * (Pattern from the Next.js "Preventing flash before hydration" guide.)
 */
export default function InlineScript({ html }: { html: string }) {
  return (
    <script
      type={typeof window === "undefined" ? "text/javascript" : "text/plain"}
      suppressHydrationWarning
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
