"use client";

import { catchError } from "next/error";

/** Error boundary for non-critical sidebar content: if it fails, it's left
 *  out and the rest of the page carries on. */
export default catchError(function HideOnError() {
  return null;
});
