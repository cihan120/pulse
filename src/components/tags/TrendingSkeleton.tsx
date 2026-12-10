import skeleton from "@/components/ui/Skeleton.module.css";
import suggestions from "@/components/users/SuggestionsSkeleton.module.css";
import styles from "./TrendingSkeleton.module.css";

/** Loading state for TrendingTags: the same card with placeholder rows. */
export default function TrendingSkeleton() {
  return (
    <div className={suggestions.card} aria-hidden="true">
      <div className={suggestions.heading}>
        <div className={`${skeleton.bar} ${suggestions.headingBar}`} />
      </div>
      <div className={styles.rows}>
        {[0, 1, 2, 3, 4].map((row) => (
          <div key={row} className={styles.row}>
            <div className={`${skeleton.bar} ${styles.tag}`} />
            <div className={`${skeleton.bar} ${styles.count}`} />
          </div>
        ))}
      </div>
    </div>
  );
}
