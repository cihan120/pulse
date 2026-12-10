import { Suspense } from "react";
import SidebarBoundary from "@/components/users/SidebarBoundary";
import TrendingCard from "@/components/tags/TrendingCard";
import TrendingSkeleton from "@/components/tags/TrendingSkeleton";
import { getTrendingTags } from "@/server/posts";

async function Trending() {
  const trending = await getTrendingTags(5);
  if (trending.tags.length === 0) return null;
  return <TrendingCard trending={trending} />;
}

/**
 * The trending tags sidebar card: the most used hashtags this week, or of
 * all time when nothing was tagged this week. Streams on its own, and is
 * left out if it fails or there are no tags.
 */
export default function TrendingTags() {
  return (
    <SidebarBoundary>
      <Suspense fallback={<TrendingSkeleton />}>
        <Trending />
      </Suspense>
    </SidebarBoundary>
  );
}
