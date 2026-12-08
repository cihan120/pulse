import ModalShell from "@/components/composer/ModalShell";

/** /create opened by a client-side navigation: the composer as a modal over
 *  the current page. Direct loads and reloads render app/create/page.tsx. */
export default function CreateModal() {
  return <ModalShell />;
}
