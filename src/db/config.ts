/* ---------- Database connection settings ----------
   Shared by the app, drizzle-kit and the seed script. With no DATABASE_URL
   set, everything uses a local SQLite file, so a fresh checkout works
   without any .env. In production, point DATABASE_URL at a hosted libSQL
   database (e.g. Turso) and set DATABASE_AUTH_TOKEN. */

import { mkdirSync } from "node:fs";
import { dirname } from "node:path";

export const LOCAL_DATABASE_URL = "file:./data/pulse.db";

export type DatabaseConfig = { url: string; authToken?: string };

export function getDatabaseConfig(): DatabaseConfig {
  const url = process.env.DATABASE_URL || LOCAL_DATABASE_URL;
  const authToken = process.env.DATABASE_AUTH_TOKEN || undefined;

  // libSQL creates a missing database file, but not its folder.
  if (url.startsWith("file:")) {
    const path = url.slice("file:".length);
    if (path !== ":memory:") mkdirSync(dirname(path), { recursive: true });
  }

  return { url, authToken };
}
