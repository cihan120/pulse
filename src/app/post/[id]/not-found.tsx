import NotFoundState from "@/components/ui/NotFoundState";

/** Shown for unknown or deleted posts (getPostPageData calls notFound()). */
export default function PostNotFound() {
  return (
    <NotFoundState
      title="This post isn't available"
      text="It may have been deleted, or the link might be wrong."
    />
  );
}
