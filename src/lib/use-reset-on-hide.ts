import { useLayoutEffect, useState } from "react";

/**
 * A key that changes whenever the component is hidden. With cacheComponents
 * the App Router keeps navigated-away segments mounted inside a hidden
 * <Activity> (back/forward cache), so local state survives. Keying a subtree
 * on this value remounts it with fresh state while it's hidden, so it is
 * clean the next time it's shown.
 */
export function useResetOnHide(): number {
  const [generation, setGeneration] = useState(0);
  useLayoutEffect(() => {
    // Cleanup runs on unmount and when Activity hides the component.
    return () => setGeneration((value) => value + 1);
  }, []);
  return generation;
}
