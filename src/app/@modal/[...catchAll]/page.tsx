/** Closes the modal on client-side navigations to any other page (e.g. the
 *  composer's "Log in" link): a slot that matches nothing would otherwise
 *  keep showing what it showed before. */
export default function CatchAll() {
  return null;
}
