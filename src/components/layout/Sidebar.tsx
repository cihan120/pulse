import TrendingTags from "@/components/tags/TrendingTags";
import WhoToFollow from "@/components/users/WhoToFollow";
import styles from "./Sidebar.module.css";

type SidebarProps = Parameters<typeof WhoToFollow>[0];

/** The sidebar of ColumnLayout: "Who to follow" (props as in WhoToFollow)
 *  over the trending tags. Each card streams on its own. */
export default function Sidebar(props: SidebarProps) {
  return (
    <div className={styles.sidebar}>
      <WhoToFollow {...props} />
      <TrendingTags />
    </div>
  );
}
