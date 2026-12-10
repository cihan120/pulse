import "server-only";
import { createDb, type Database } from "@/db/client";

// One connection per server process. In development, keep it on globalThis
// so hot reloads don't open a new one on every edit.
const globalForDb = globalThis as typeof globalThis & { pulseDb?: Database };

export const db = globalForDb.pulseDb ?? createDb();

if (process.env.NODE_ENV !== "production") globalForDb.pulseDb = db;
