import "server-only";

/** Ids are UUIDs (36 characters). Anything else from the client can't
 *  match a row, so it's rejected before reaching the database. */
const ID_PATTERN = /^[0-9a-f-]{36}$/i;

/** True if `value` has the shape of a row id. */
export function isId(value: unknown): value is string {
  return typeof value === "string" && ID_PATTERN.test(value);
}
