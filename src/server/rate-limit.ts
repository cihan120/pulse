import "server-only";
import { headers } from "next/headers";

/* ---------- Rate limiting ----------
   A fixed-window counter kept in memory. Good enough to slow down password
   guessing and spam on a single server, but each server instance (and each
   serverless instance) counts on its own, and counts reset on restart. A
   multi-instance deployment would move this to a shared store (e.g. Redis)
   or the host's rate limiting. */

type Window = { count: number; resetAt: number };

export type RateLimitRule = {
  /** Requests allowed per window. */
  limit: number;
  windowMs: number;
};

export type RateLimitResult = { ok: true } | { ok: false; retryAfterMs: number };

const windows = new Map<string, Window>();

/** Drop finished windows once the map grows, so it can't grow unbounded. */
const PRUNE_AT = 10_000;

function prune(now: number) {
  for (const [key, window] of windows) {
    if (window.resetAt <= now) windows.delete(key);
  }
}

/** Counts one request for `key` (e.g. "login:203.0.113.7"). */
export function rateLimit(key: string, rule: RateLimitRule): RateLimitResult {
  const now = Date.now();
  if (windows.size >= PRUNE_AT) prune(now);

  const window = windows.get(key);
  if (!window || window.resetAt <= now) {
    windows.set(key, { count: 1, resetAt: now + rule.windowMs });
    return { ok: true };
  }
  if (window.count >= rule.limit) {
    return { ok: false, retryAfterMs: window.resetAt - now };
  }
  window.count += 1;
  return { ok: true };
}

/**
 * The client's IP address, for rate limiting signed-out requests. Taken
 * from the last X-Forwarded-For entry: the one added by the nearest proxy
 * (or by Next itself), not a value the client sent ahead of it. Without a
 * proxy in front clients can still spoof it, so treat it as a best-effort
 * key, not an identity.
 */
export async function clientIp(): Promise<string> {
  const headerList = await headers();
  const forwarded = headerList.get("x-forwarded-for")?.split(",").at(-1)?.trim();
  return forwarded || headerList.get("x-real-ip")?.trim() || "unknown";
}
