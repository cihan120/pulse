import type { Metadata } from "next";
import PageShell from "@/components/composer/PageShell";
import styles from "./page.module.css";

export const metadata: Metadata = {
  title: "Create post · Pulse",
};

/** /create on a direct load or reload: the composer as a full page. */
export default function CreatePage() {
  // The header is rendered by the root layout.
  return (
    <main className={styles.main}>
      <PageShell />
    </main>
  );
}
