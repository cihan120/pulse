import skeleton from "@/components/ui/Skeleton.module.css";
import styles from "./SuggestionsSkeleton.module.css";

/** Loading state for WhoToFollow: the same card with three placeholder rows. */
export default function SuggestionsSkeleton() {
  return (
    <div className={styles.card} aria-hidden="true">
      <div className={styles.heading}>
        <div className={`${skeleton.bar} ${styles.headingBar}`} />
      </div>
      <div className={styles.rows}>
        {[0, 1, 2].map((row) => (
          <div key={row} className={styles.row}>
            <div className={`${skeleton.circle} ${styles.avatar}`} />
            <div className={styles.lines}>
              <div className={`${skeleton.bar} ${styles.name}`} />
              <div className={`${skeleton.bar} ${styles.handle}`} />
            </div>
            <div className={`${skeleton.block} ${styles.pill}`} />
          </div>
        ))}
      </div>
    </div>
  );
}
