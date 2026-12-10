import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import { getDatabaseConfig } from "@/db/config";
import * as schema from "@/db/schema";

/** A Drizzle instance over a new libSQL connection. The app uses the shared
 *  one from `@/server/db`; scripts (e.g. the seed) create their own. */
export function createDb() {
  const client = createClient(getDatabaseConfig());
  return drizzle({ client, schema });
}

export type Database = ReturnType<typeof createDb>;
