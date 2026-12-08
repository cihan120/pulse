import { PenLine } from "lucide-react";
import CreateButton from "@/components/ui/CreateButton";
import styles from "./EmptyFeed.module.css";

export default function EmptyFeed() {
  return (
    <div className={styles.empty}>
      <span className={styles.badge} aria-hidden="true">
        <PenLine size={28} />
      </span>
      <h2 className={styles.title}>Your feed is quiet</h2>
      <p className={styles.text}>
        Posts from people you follow will show up here. Start the conversation
        with your first post.
      </p>
      <CreateButton label="Create a post" className={styles.cta} />
    </div>
  );
}
