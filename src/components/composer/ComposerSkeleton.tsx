import shellStyles from "./PageShell.module.css";
import styles from "./ComposerSkeleton.module.css";

/** Loading state for the full-page composer (/create): the PageShell card
 *  with placeholders in the composer's grid, so nothing moves when the
 *  real composer streams in. */
export default function ComposerSkeleton() {
  return (
    <div className={shellStyles.card} aria-busy="true">
      <div className={styles.skeleton} aria-hidden="true">
        <span className={`${styles.circle} ${styles.dismiss}`} />
        <span className={styles.title}>Create post</span>
        <div className={styles.body}>
          <span className={`${styles.circle} ${styles.avatar}`} />
          <div>
            <div className={styles.meta}>
              <span className={`${styles.bar} ${styles.name}`} />
              <span className={`${styles.bar} ${styles.handle}`} />
            </div>
          </div>
        </div>
        <div className={styles.tools}>
          <span className={`${styles.circle} ${styles.attach}`} />
        </div>
        <span className={`${styles.pill} ${styles.cancel}`} />
        <span className={`${styles.pill} ${styles.submit}`} />
      </div>
      <p role="status" className="visuallyHidden">
        Loading the composer…
      </p>
    </div>
  );
}
