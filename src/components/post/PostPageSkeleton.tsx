import styles from "./PostPageSkeleton.module.css";

/** Loading state for the post page: the expanded post and its comments,
 *  with the same footprint as PostCard (detail) and CommentsSection. */
export default function PostPageSkeleton() {
  return (
    <>
      <div className={styles.post} aria-hidden="true">
        <div className={styles.author}>
          <div className={styles.avatar} />
          <div className={styles.identity}>
            <div className={`${styles.bar} ${styles.name}`} />
            <div className={`${styles.bar} ${styles.handle}`} />
          </div>
        </div>
        <div className={styles.body}>
          <div className={styles.bar} />
          <div className={styles.bar} />
          <div className={styles.bar} />
        </div>
        <div className={`${styles.bar} ${styles.time}`} />
        <div className={styles.actions}>
          <div className={`${styles.bar} ${styles.action}`} />
          <div className={`${styles.bar} ${styles.action}`} />
          <div className={`${styles.bar} ${styles.action}`} />
          <div className={`${styles.bar} ${styles.action}`} />
        </div>
      </div>

      <div className={styles.comments}>
        <div aria-hidden="true">
          <div className={`${styles.bar} ${styles.heading}`} />
          {[0, 1].map((row) => (
            <div key={row} className={styles.comment}>
              <div className={styles.commentAvatar} />
              <div className={styles.commentLines}>
                <div className={`${styles.bar} ${styles.commentMeta}`} />
                <div className={styles.bar} />
              </div>
            </div>
          ))}
        </div>
        <p role="status" className="visuallyHidden">
          Loading post…
        </p>
      </div>
    </>
  );
}
