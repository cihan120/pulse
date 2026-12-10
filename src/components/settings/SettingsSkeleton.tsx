import skeleton from "@/components/ui/Skeleton.module.css";
import styles from "./SettingsSkeleton.module.css";

/** Loading state for the settings section: heading, then the three fields
 *  and the Save button, at their real sizes. */
export default function SettingsSkeleton() {
  return (
    <div className={styles.section}>
      <div aria-hidden="true">
        <div className={`${skeleton.bar} ${styles.heading}`} />
        <div className={`${skeleton.bar} ${styles.subtitle}`} />
        <div className={styles.fields}>
          {["handle", "name", "bio"].map((key) => (
            <div key={key} className={styles.field}>
              <div className={`${skeleton.bar} ${styles.label}`} />
              <div
                className={`${skeleton.block} ${styles.box} ${key === "bio" ? styles.bio : ""}`}
              />
            </div>
          ))}
          <div className={`${skeleton.block} ${styles.pill}`} />
        </div>
      </div>
      <p role="status" className="visuallyHidden">
        Loading settings…
      </p>
    </div>
  );
}
