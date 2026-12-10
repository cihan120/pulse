import { Suspense } from "react";
import type { Metadata } from "next";
import ComposerSkeleton from "@/components/composer/ComposerSkeleton";
import PageShell from "@/components/composer/PageShell";
import { requireCurrentUser } from "@/server/current-user";
import styles from "./page.module.css";

export const metadata: Metadata = {
  title: "Create post · Pulse",
};

// Reads the session (request data), so it renders per request inside the
// Suspense boundary. Signed-out visitors are sent to /login?next=/create
// (the proxy usually does this first; this is the check that counts).
async function CreateComposer() {
  const user = await requireCurrentUser("/create");
  return <PageShell user={{ name: user.name, handle: user.handle }} />;
}

/** /create on a direct load or reload: the composer as a full page. */
export default function CreatePage() {
  // The header is rendered by the root layout.
  return (
    <main className={styles.main}>
      <Suspense fallback={<ComposerSkeleton />}>
        <CreateComposer />
      </Suspense>
    </main>
  );
}
