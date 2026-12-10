"use client";

import { useEffect, useState, type ReactNode } from "react";
import { showSuggestionsInView } from "@/lib/suggestions-in-view";
import { useResetOnHide } from "@/lib/use-reset-on-hide";

type LatchedEmptyStateProps = {
  /** The empty state, or null when there's content to show. */
  empty: ReactNode;
  /** The content, shown when there's no empty state. */
  children?: ReactNode;
  /** The empty state lists people to follow: hide the sidebar's
   *  suggestions while it's shown. */
  hasSuggestions?: boolean;
};

function Latch({ empty, children = null, hasSuggestions = false }: LatchedEmptyStateProps) {
  // The first values are kept: later server renders don't replace them.
  const [latched] = useState({ empty, hasSuggestions });

  const showingSuggestions = latched.hasSuggestions && latched.empty !== null;
  useEffect(() => {
    if (showingSuggestions) return showSuggestionsInView();
  }, [showingSuggestions]);

  return latched.empty ?? children;
}

/**
 * Keeps an empty state on screen for the rest of the visit once it has
 * been shown. Following someone from its suggestions refreshes the page's
 * data, which would otherwise swap the empty state for the feed (or a list)
 * at once: the other suggestions would vanish and keyboard focus would drop
 * to the page. The next visit starts from the latest content, including
 * coming back to a page the router kept in the background.
 */
export default function LatchedEmptyState(props: LatchedEmptyStateProps) {
  const generation = useResetOnHide();
  return <Latch key={generation} {...props} />;
}
