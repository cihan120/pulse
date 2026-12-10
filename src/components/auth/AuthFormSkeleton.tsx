import styles from "./AuthFormSkeleton.module.css";

type AuthFormSkeletonProps = {
  /** One entry per field: whether it has a hint line under the input. */
  fields: boolean[];
};

/** Decorative placeholder with the footprint of LoginForm / SignupForm,
 *  shown while the page checks the session. */
export default function AuthFormSkeleton({ fields }: AuthFormSkeletonProps) {
  return (
    <div className={styles.skeleton} aria-busy="true">
      <div aria-hidden="true">
        <div className={`${styles.block} ${styles.pill}`} />
        <div className={`${styles.bar} ${styles.note}`} />
        <div className={styles.divider} />
        <div className={styles.fields}>
          {fields.map((hasHint, index) => (
            <div key={index} className={styles.field}>
              <div className={`${styles.bar} ${styles.label}`} />
              <div className={`${styles.block} ${styles.input}`} />
              {hasHint && <div className={`${styles.bar} ${styles.hint}`} />}
            </div>
          ))}
          <div className={`${styles.block} ${styles.pill} ${styles.submit}`} />
        </div>
        <div className={`${styles.bar} ${styles.footer}`} />
      </div>
      <p role="status" className="visuallyHidden">
        Loading…
      </p>
    </div>
  );
}
