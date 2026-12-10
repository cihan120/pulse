/* ---------- Suggestions shown in the page ----------
   An empty state that lists people to follow (the Following feed, your own
   empty Following list) stays on screen while you follow them, even after
   the server has moved on (see LatchedEmptyState). While it does, the
   sidebar's "Who to follow" card hides, so the same people aren't
   suggested twice. Counted, and only while mounted and visible: a page
   kept hidden in the background runs no effects. */

let shown = 0;
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((listener) => listener());
}

export function subscribeSuggestionsInView(onChange: () => void) {
  listeners.add(onChange);
  return () => {
    listeners.delete(onChange);
  };
}

export const getSuggestionsInView = () => shown > 0;
export const getServerSuggestionsInView = () => false;

/** Marks suggestions as shown in the page until the returned cleanup runs. */
export function showSuggestionsInView() {
  shown++;
  emit();
  return () => {
    shown--;
    emit();
  };
}
