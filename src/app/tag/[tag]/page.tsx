import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Hash } from "lucide-react";
import EmptyFeed from "@/components/feed/EmptyFeed";
import FeedSkeleton from "@/components/feed/FeedSkeleton";
import PagedFeed from "@/components/feed/PagedFeed";
import ColumnLayout from "@/components/layout/ColumnLayout";
import Sidebar from "@/components/layout/Sidebar";
import { hashtagPath, parseHashtag } from "@/lib/post-tokens";
import { getCurrentUser } from "@/server/current-user";
import { getTagPosts } from "@/server/posts";
import page from "@/components/ui/PageCard.module.css";

type Params = PageProps<"/tag/[tag]">["params"];

/** A URL segment, percent-decoded, or null if its escapes are invalid.
 *  Pages can receive a non-ASCII segment still encoded ("caf%C3%A9") where
 *  generateMetadata gets it decoded; tags never contain "%", so decoding
 *  is safe either way. */
function decodeSegment(segment: string): string | null {
  try {
    return segment.includes("%") ? decodeURIComponent(segment) : segment;
  } catch {
    return null;
  }
}

/** The normalized tag in the URL (/tag/Design is #design); not-found for
 *  anything that can't be a tag. */
async function tagFrom(params: Params): Promise<string> {
  const tag = parseHashtag(decodeSegment((await params).tag));
  if (!tag) notFound();
  return tag;
}

export async function generateMetadata({
  params,
}: PageProps<"/tag/[tag]">): Promise<Metadata> {
  const tag = await tagFrom(params);
  return {
    title: `#${tag} on Pulse`,
    alternates: { canonical: hashtagPath(tag) },
  };
}

// Read params and the session (request data), so they render per request
// inside Suspense boundaries.

async function TagTitle({ params }: { params: Params }) {
  return <h1 className={page.titleClipped}>#{await tagFrom(params)}</h1>;
}

async function TagPosts({ params }: { params: Params }) {
  const tag = await tagFrom(params);
  const viewer = await getCurrentUser();
  const page = await getTagPosts(tag, viewer?.id ?? null, null);
  return (
    <PagedFeed
      bare
      source={{ kind: "tag", tag }}
      page={page}
      signedIn={viewer !== null}
      empty={
        <EmptyFeed
          icon={Hash}
          title={`No posts with #${tag} yet`}
          text="Use the tag in a post and it'll show up here."
        />
      }
    />
  );
}

export default function TagPage({ params }: PageProps<"/tag/[tag]">) {
  return (
    <ColumnLayout aside={<Sidebar />}>
      <div className={page.card}>
        <div className={page.bar}>
          <Link href="/" className={page.back} aria-label="Back to feed">
            <ArrowLeft size={20} aria-hidden="true" />
          </Link>
          <Suspense fallback={<h1 className={page.title}>Tag</h1>}>
            <TagTitle params={params} />
          </Suspense>
        </div>
        <Suspense fallback={<FeedSkeleton bare />}>
          <TagPosts params={params} />
        </Suspense>
      </div>
    </ColumnLayout>
  );
}
