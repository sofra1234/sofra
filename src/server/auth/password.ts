import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

/**
 * promisify() picks the three-argument overload, which has no options
 * parameter, so the cost parameters below would be silently ignored. The
 * cast restores the signature that takes them.
 */
const scryptAsync = promisify(scrypt) as (
  password: string,
  salt: Buffer,
  keylen: number,
  options: { N: number; r: number; p: number; maxmem: number },
) => Promise<Buffer>;

/**
 * Password hashing.
 *
 * scrypt from Node's own crypto, so there is no native dependency to build
 * on a deploy host. The cost parameters below are the OWASP-recommended
 * minimum (N = 2^17, r = 8, p = 1). A hash takes a few hundred milliseconds,
 * which is the point: it is what makes a stolen hash expensive to attack.
 *
 * When this moves to Supabase, authentication moves with it and this file
 * should be deleted rather than kept "just in case". Two places that can
 * verify a password is one too many.
 */
const COST = 2 ** 17;
const BLOCK_SIZE = 8;
const PARALLELISATION = 1;
const KEY_LENGTH = 64;
const SALT_LENGTH = 16;

/** Node's default 32 MiB buffer is too small for N = 2^17. */
const MAX_MEMORY = 256 * 1024 * 1024;

async function derive(password: string, salt: Buffer): Promise<Buffer> {
  return (await scryptAsync(password.normalize("NFKC"), salt, KEY_LENGTH, {
    N: COST,
    r: BLOCK_SIZE,
    p: PARALLELISATION,
    maxmem: MAX_MEMORY,
  })) as Buffer;
}

/** `scrypt$N$r$p$salt$hash`, so the parameters travel with the hash. */
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(SALT_LENGTH);
  const key = await derive(password, salt);

  return [
    "scrypt",
    COST,
    BLOCK_SIZE,
    PARALLELISATION,
    salt.toString("base64url"),
    key.toString("base64url"),
  ].join("$");
}

/**
 * Verify a password.
 *
 * Returns false rather than throwing on a malformed hash, so a corrupt row
 * denies access instead of revealing itself through a different error.
 */
export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const parts = stored.split("$");

  if (parts.length !== 6 || parts[0] !== "scrypt") {
    return false;
  }

  const [, costText, blockText, parallelText, saltText, keyText] = parts;

  const cost = Number(costText);
  const blockSize = Number(blockText);
  const parallelisation = Number(parallelText);

  if (!Number.isInteger(cost) || !Number.isInteger(blockSize) || !Number.isInteger(parallelisation)) {
    return false;
  }

  try {
    const salt = Buffer.from(saltText ?? "", "base64url");
    const expected = Buffer.from(keyText ?? "", "base64url");

    const actual = (await scryptAsync(password.normalize("NFKC"), salt, expected.length, {
      N: cost,
      r: blockSize,
      p: parallelisation,
      maxmem: MAX_MEMORY,
    })) as Buffer;

    return actual.length === expected.length && timingSafeEqual(actual, expected);
  } catch {
    return false;
  }
}
