import skeleton from "@/components/ui/Skeleton.module.css";
import styles from "./UserListSkeleton.module.css";

/** Loading state for a followers or following list: six placeholder
 *  UserRows. */
export default function UserListSkeleton() {
  return (
    <div>
      <div className={styles.rows} aria-hidden="true">
        {[0, 1, 2, 3, 4, 5].map((row) => (
          <div key={row} className={styles.row}>
            <div className={`${skeleton.circle} ${styles.avatar}`} />
            <div className={styles.lines}>
              <div className={`${skeleton.bar} ${styles.name}`} />
              <div className={`${skeleton.bar} ${styles.handle}`} />
            </div>
            <div className={`${skeleton.block} ${styles.pill}`} />
            <div className={`${skeleton.bar} ${styles.bio}`} />
          </div>
        ))}
      </div>
      <p role="status" className="visuallyHidden">
        Loading people…
      </p>
    </div>
  );
}
