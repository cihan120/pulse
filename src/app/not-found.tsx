import NotFoundState from "@/components/ui/NotFoundState";

/** Unknown URLs, and notFound() anywhere without a closer not-found file. */
export default function NotFound() {
  return (
    <NotFoundState
      title="This page doesn't exist"
      text="The link may be broken, or the page may have moved."
    />
  );
}
