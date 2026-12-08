import styles from "./PostSkeleton.module.css";

/** Decorative placeholder with the same footprint as a PostCard. */
export default function PostSkeleton() {
  return (
    <div className={styles.skeleton} aria-hidden="true">
      <div className={styles.avatar} />
      <div>
        <div className={styles.meta}>
          <div className={`${styles.bar} ${styles.name}`} />
          <div className={`${styles.bar} ${styles.handle}`} />
        </div>
        <div className={styles.body}>
          <div className={styles.bar} />
          <div className={styles.bar} />
          <div className={styles.bar} />
        </div>
        <div className={styles.actions}>
          <div className={`${styles.bar} ${styles.action}`} />
          <div className={`${styles.bar} ${styles.action}`} />
          <div className={`${styles.bar} ${styles.action}`} />
          <div className={`${styles.bar} ${styles.action}`} />
        </div>
      </div>
    </div>
  );
}
