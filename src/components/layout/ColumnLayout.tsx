import type { ReactNode } from "react";
import styles from "./ColumnLayout.module.css";

type ColumnLayoutProps = {
  children: ReactNode;
  /** Sidebar content (e.g. WhoToFollow), shown from 1080px. The column is
   *  reserved either way, so the main column never moves between pages. */
  aside?: ReactNode;
};

/** The page grid: the main column, and a sidebar on wide screens. */
export default function ColumnLayout({ children, aside }: ColumnLayoutProps) {
  return (
    <div className={styles.layout}>
      <main className={styles.main}>{children}</main>
      <div className={styles.aside} aria-hidden={aside ? undefined : true}>
        {aside}
      </div>
    </div>
  );
}
