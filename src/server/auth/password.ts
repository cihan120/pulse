/* ---------- Password hashing ----------
   scrypt from node:crypto: memory-hard, built in, no native dependencies.
   Hashes are self-describing, so the cost can be raised later without
   breaking existing ones:

     scrypt$N=32768,r=8,p=1$<salt, base64url>$<key, base64url>

   No "server-only" import: the seed script (plain Node, outside Next.js)
   uses it too. node:crypto keeps it out of client bundles regardless. */

import { randomBytes, scrypt, timingSafeEqual, type ScryptOptions } from "node:crypto";

type Params = { N: number; r: number; p: number };

/** 32 MiB per hash; about 50-100 ms on a typical machine. */
const DEFAULT_PARAMS: Params = { N: 2 ** 15, r: 8, p: 1 };
const SALT_BYTES = 16;
const KEY_BYTES = 32;

/** Guards against a stored hash (or a bug) asking for absurd costs. */
const MAX_N = 2 ** 20;

function deriveKey(password: string, salt: Buffer, params: Params, keyLength: number) {
  const options: ScryptOptions = {
    ...params,
    // scrypt needs about 128 * N * r bytes; Node's default cap is 32 MiB.
    maxmem: 128 * params.N * params.r * 2,
  };
  return new Promise<Buffer>((resolve, reject) => {
    scrypt(password.normalize("NFKC"), salt, keyLength, options, (error, key) =>
      error ? reject(error) : resolve(key),
    );
  });
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(SALT_BYTES);
  const key = await deriveKey(password, salt, DEFAULT_PARAMS, KEY_BYTES);
  const { N, r, p } = DEFAULT_PARAMS;
  return `scrypt$N=${N},r=${r},p=${p}$${salt.toString("base64url")}$${key.toString("base64url")}`;
}

function parseHash(hash: string) {
  const [scheme, paramString, saltString, keyString, ...rest] = hash.split("$");
  if (scheme !== "scrypt" || !paramString || !saltString || !keyString || rest.length) {
    return null;
  }
  const params = Object.fromEntries(
    paramString.split(",").map((pair) => {
      const [name, value] = pair.split("=");
      return [name, Number(value)];
    }),
  );
  const { N, r, p } = params;
  const valid =
    Number.isInteger(N) && N > 1 && N <= MAX_N && (N & (N - 1)) === 0 &&
    Number.isInteger(r) && r > 0 && r <= 32 &&
    Number.isInteger(p) && p > 0 && p <= 16;
  if (!valid) return null;

  const salt = Buffer.from(saltString, "base64url");
  const key = Buffer.from(keyString, "base64url");
  if (salt.length === 0 || key.length === 0) return null;
  return { params: { N, r, p } as Params, salt, key };
}

/** True if `password` matches `hash`. A malformed hash never matches. */
export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  const parsed = parseHash(hash);
  if (!parsed) return false;
  const key = await deriveKey(password, parsed.salt, parsed.params, parsed.key.length);
  return timingSafeEqual(key, parsed.key);
}

let dummyHash: Promise<string> | undefined;

/**
 * Burns the same time as a real check, for logins with an unknown handle,
 * so response times don't reveal which handles exist. Always false.
 */
export async function verifyDummyPassword(password: string): Promise<false> {
  dummyHash ??= hashPassword("dummy password for timing");
  await verifyPassword(password, await dummyHash);
  return false;
}
