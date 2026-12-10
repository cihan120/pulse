import { Suspense } from "react";
import ModalShell from "@/components/composer/ModalShell";
import { requireCurrentUser } from "@/server/current-user";

// Reads the session, so it streams in behind the boundary. Signed-out
// visitors are sent to /login?next=/create.
async function CreateComposerModal() {
  const user = await requireCurrentUser("/create");
  return <ModalShell user={{ name: user.name, handle: user.handle }} />;
}

/** /create opened by a client-side navigation: the composer as a modal over
 *  the current page. Direct loads and reloads render app/create/page.tsx. */
export default function CreateModal() {
  // No fallback: ModalShell opens its own <dialog> on mount, so a
  // placeholder dialog would close and reopen (a visible flash). The
  // session read is quick, and the composer route is prefetched.
  return (
    <Suspense fallback={null}>
      <CreateComposerModal />
    </Suspense>
  );
}
