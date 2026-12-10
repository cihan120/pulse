import FeedSkeleton from "@/components/feed/FeedSkeleton";
import page from "@/components/ui/PageCard.module.css";
import skeleton from "@/components/ui/Skeleton.module.css";
import header from "./ProfileHeader.module.css";
import styles from "./ProfileSkeleton.module.css";

/** Loading title for the profile's title bar (name over post count). */
export function ProfileTitleSkeleton() {
  return (
    <div className={page.titleSkeleton} aria-hidden="true">
      <div className={`${skeleton.bar} ${styles.titleMain}`} />
      <div className={`${skeleton.bar} ${styles.titleSub}`} />
    </div>
  );
}

/** Loading state for the profile header and its posts, in the header's
 *  grid, so nothing moves when the profile arrives. */
export default function ProfileSkeleton() {
  return (
    <>
      <div className={header.profile} aria-hidden="true">
        <div className={header.avatar}>
          <div className={`${skeleton.circle} ${styles.avatar}`} />
        </div>
        <div className={header.identity}>
          <div className={`${skeleton.bar} ${styles.name}`} />
          <div className={`${skeleton.bar} ${styles.handle}`} />
          <div className={styles.bio}>
            <div className={skeleton.bar} />
            <div className={skeleton.bar} />
          </div>
          <div className={`${skeleton.bar} ${styles.joined}`} />
        </div>
        <div className={header.action}>
          <div className={`${skeleton.block} ${styles.pill}`} />
        </div>
        <div className={`${header.stats} ${styles.stats}`}>
          <div className={`${skeleton.bar} ${styles.stat}`} />
          <div className={`${skeleton.bar} ${styles.stat}`} />
        </div>
      </div>
      <FeedSkeleton bare />
    </>
  );
}
