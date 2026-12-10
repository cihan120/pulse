"use client";

import { useEffect, useId, useRef } from "react";
import { useRouter } from "next/navigation";
import Composer, { type ComposerHandle } from "@/components/composer/Composer";
import type { UserSummary } from "@/lib/users";
import { onComposerFocusRequest } from "@/lib/focus-composer";
import { highlightPost } from "@/lib/new-post-highlight";
import { useHydrated } from "@/lib/use-hydrated";
import { useResetOnHide } from "@/lib/use-reset-on-hide";
import styles from "./PageShell.module.css";

/** The composer as a full page: /create on a direct load or reload. */
export default function PageShell({ user }: { user: UserSummary }) {
  const router = useRouter();
  const titleId = useId();
  const composerRef = useRef<ComposerHandle>(null);
  const hydrated = useHydrated();
  // With cacheComponents the page stays mounted but hidden (<Activity>)
  // after navigating away; remount the composer while hidden so returning
  // with Back shows a fresh one (plus any saved session draft), not the
  // discarded text or a stale confirm bar.
  const generation = useResetOnHide();

  // The page exists only to write a post: focus the text whenever it's
  // shown (Activity re-runs effects), after the post-hydration remount, and
  // when the header Create button is clicked while already here.
  useEffect(() => {
    composerRef.current?.focus();
    return onComposerFocusRequest(() => composerRef.current?.focus());
  }, [hydrated, generation]);

  return (
    <div className={styles.card}>
      {/* The prerendered composer is always empty. Once hydrated it remounts
          and restores a saved session draft, without a hydration mismatch. */}
      <Composer
        author={user}
        key={`${hydrated ? "client" : "server"}-${generation}`}
        ref={composerRef}
        variant="page"
        titleId={titleId}
        restoreDraft={hydrated}
        onDismiss={() => router.push("/")}
        onPosted={(postId) => {
          highlightPost(postId);
          // Replace, so Back doesn't return to an empty composer.
          router.replace("/");
        }}
      />
    </div>
  );
}
