import { useSyncExternalStore } from "react";

const subscribeNever = () => () => {};
const getClient = () => true;
const getServer = () => false;

/**
 * false for the prerendered HTML and the hydration render, true afterwards
 * (and on any client-only mount). Lets browser-only values be read without
 * a hydration mismatch.
 */
export function useHydrated(): boolean {
  return useSyncExternalStore(subscribeNever, getClient, getServer);
}
