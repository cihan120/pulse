import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import PostCard from "@/components/feed/PostCard";
import ColumnLayout from "@/components/layout/ColumnLayout";
import CommentsSection from "@/components/post/CommentsSection";
import PostPageSkeleton from "@/components/post/PostPageSkeleton";
import WhoToFollow from "@/components/users/WhoToFollow";
import { getPostPageData } from "@/server/post-page";
import styles from "@/components/ui/PageCard.module.css";

const TITLE_EXCERPT_LENGTH = 60;

export async function generateMetadata({
  params,
}: PageProps<"/post/[id]">): Promise<Metadata> {
  const { id } = await params;
  const { post } = await getPostPageData(id);
  const excerpt =
    post.body.length > TITLE_EXCERPT_LENGTH
      ? `${post.body.slice(0, TITLE_EXCERPT_LENGTH).trimEnd()}…`
      : post.body;
  return { title: `${post.author.name} on Pulse: "${excerpt}"` };
}

// Reads params and the session (request data), so it renders per request
// inside the Suspense boundary. Unknown ids end in not-found.tsx.
async function PostDetail({
  params,
}: {
  params: PageProps<"/post/[id]">["params"];
}) {
  const { id } = await params;
  const { post, comments, viewer } = await getPostPageData(id);
  return (
    <>
      <PostCard post={post} variant="detail" signedIn={viewer !== null} eagerImage />
      <CommentsSection
        postId={post.id}
        comments={comments}
        commentCount={post.counts.comments}
        viewer={viewer}
      />
    </>
  );
}

export default function PostPage({ params }: PageProps<"/post/[id]">) {
  // The header is rendered by the root layout; the title bar is static, so
  // it's part of the prerendered shell.
  return (
    <ColumnLayout aside={<WhoToFollow />}>
      <div className={styles.card}>
        <div className={styles.bar}>
          <Link href="/" className={styles.back} aria-label="Back to feed">
            <ArrowLeft size={20} aria-hidden="true" />
          </Link>
          <h1 className={styles.title}>Post</h1>
        </div>
        <Suspense fallback={<PostPageSkeleton />}>
          <PostDetail params={params} />
        </Suspense>
      </div>
    </ColumnLayout>
  );
}
