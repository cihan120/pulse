import { useId } from "react";
import Link from "next/link";
import { countLabel } from "@/lib/format";
import { hashtagPath } from "@/lib/post-tokens";
import type { TrendingTags } from "@/lib/search";
import card from "@/components/users/WhoToFollow.module.css";
import styles from "./TrendingCard.module.css";

/** A ranked list of tags, each linking to its page, with its post count. */
export default function TrendingCard({ trending }: { trending: TrendingTags }) {
  const headingId = useId();
  return (
    <aside className={card.card} aria-labelledby={headingId}>
      <h2 id={headingId} className={card.heading}>
        {trending.period === "week" ? "Trending" : "Popular tags"}
      </h2>
      <ol className={styles.list}>
        {trending.tags.map(({ tag, count }) => (
          <li key={tag}>
            <Link href={hashtagPath(tag)} className={styles.link}>
              <span className={styles.tag}>#{tag}</span>{" "}
              <span className={styles.count}>{countLabel(count, "post")}</span>
            </Link>
          </li>
        ))}
      </ol>
    </aside>
  );
}
