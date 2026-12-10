import Link from "next/link";
import { ArrowLeft, SearchX } from "lucide-react";
import ColumnLayout from "@/components/layout/ColumnLayout";
import styles from "./NotFoundState.module.css";

type NotFoundStateProps = {
  title: string;
  text: string;
};

/** A whole page saying something doesn't exist, in the page card with the
 *  empty feed's look, and a way back home. */
export default function NotFoundState({ title, text }: NotFoundStateProps) {
  return (
    <ColumnLayout>
      <div className={styles.card}>
        <div className={styles.empty}>
          <span className={styles.badge} aria-hidden="true">
            <SearchX size={28} />
          </span>
          <h1 className={styles.title}>{title}</h1>
          <p className={styles.text}>{text}</p>
          <Link href="/" className={styles.cta}>
            <ArrowLeft size={18} aria-hidden="true" />
            Back to home
          </Link>
        </div>
      </div>
    </ColumnLayout>
  );
}
