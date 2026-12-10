import NotFoundState from "@/components/ui/NotFoundState";

/** Shown for unknown handles (getProfilePageData calls notFound()). */
export default function ProfileNotFound() {
  return (
    <NotFoundState
      title="This account doesn't exist"
      text="Check the handle, or the link might be wrong."
    />
  );
}
