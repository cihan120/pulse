/* Lets the header Create button focus the page composer when the user is
   already on /create, instead of navigating (which the modal route would
   intercept and open a second composer). */

const FOCUS_EVENT = "pulse:focus-composer";

export function requestComposerFocus() {
  window.dispatchEvent(new Event(FOCUS_EVENT));
}

export function onComposerFocusRequest(listener: () => void) {
  window.addEventListener(FOCUS_EVENT, listener);
  return () => window.removeEventListener(FOCUS_EVENT, listener);
}
