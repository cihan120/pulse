import type { ReactNode } from "react";
import { PenLine, type LucideIcon } from "lucide-react";
import CreateButton from "@/components/ui/CreateButton";
import styles from "./EmptyFeed.module.css";

type EmptyFeedProps = {
  icon?: LucideIcon;
  title?: string;
  text?: string;
  /** Call to action (and anything else) under the text. Defaults to a
   *  Create button; pass `null` for none. */
  children?: ReactNode;
};

/** An empty list: a badge, a title, a line of text and an optional action.
 *  The defaults are the home feed's. */
export default function EmptyFeed({
  icon: Icon = PenLine,
  title = "Your feed is quiet",
  text = "Posts from people you follow will show up here. Start the conversation with your first post.",
  children = <CreateButton label="Create a post" className={styles.cta} />,
}: EmptyFeedProps) {
  return (
    <div className={styles.empty}>
      <span className={styles.badge} aria-hidden="true">
        <Icon size={28} />
      </span>
      <h2 className={styles.title}>{title}</h2>
      <p className={styles.text}>{text}</p>
      {children}
    </div>
  );
}
