import crypto from 'crypto';

/**
 * Password / PIN hashing.
 *
 * Older rows were stored as a bare SHA-256 hex digest, which is fast to brute
 * force: a 6-digit PIN falls in milliseconds. New hashes use scrypt with a
 * per-user random salt, so the same PIN hashes differently for every account.
 *
 * `scrypt$<N>$<r>$<p>$<saltHex>$<derivedHex>` — N/r/p are stored so the cost can
 * be raised later without breaking existing rows.
 */

const SCRYPT_N = 16384;
const SCRYPT_R = 8;
const SCRYPT_P = 1;
const KEY_LENGTH = 64;
const SALT_BYTES = 16;
const PREFIX = 'scrypt';

function derive(secret: string, saltHex: string, N: number, r: number, p: number, keyLength: number): Promise<Buffer> {
  const options: crypto.ScryptOptions = { N, r, p, maxmem: 128 * N * r * 2 };
  return new Promise((resolve, reject) => {
    crypto.scrypt(secret, Buffer.from(saltHex, 'hex'), keyLength, options, (err, key) => {
      if (err) reject(err);
      else resolve(key);
    });
  });
}

export function isLegacyHash(stored: string): boolean {
  return !stored.startsWith(`${PREFIX}$`);
}

export async function hashSecret(secret: string): Promise<string> {
  const saltHex = crypto.randomBytes(SALT_BYTES).toString('hex');
  const key = await derive(secret, saltHex, SCRYPT_N, SCRYPT_R, SCRYPT_P, KEY_LENGTH);
  return [PREFIX, SCRYPT_N, SCRYPT_R, SCRYPT_P, saltHex, key.toString('hex')].join('$');
}

function safeEqualHex(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'hex');
  const bufB = Buffer.from(b, 'hex');
  if (bufA.length !== bufB.length || bufA.length === 0) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Verifies a secret against a stored hash, supporting both the current scrypt
 * format and legacy sha256 rows. Never throws: a corrupt row is a failed login.
 */
export async function verifySecret(secret: string, stored: string | null | undefined): Promise<boolean> {
  if (!secret || !stored) return false;

  if (isLegacyHash(stored)) {
    const digest = crypto.createHash('sha256').update(secret).digest('hex');
    return safeEqualHex(digest, stored);
  }

  const parts = stored.split('$');
  if (parts.length !== 6) return false;

  const N = Number(parts[1]);
  const r = Number(parts[2]);
  const p = Number(parts[3]);
  const saltHex = parts[4];
  const expectedHex = parts[5];
  if (!Number.isFinite(N) || !Number.isFinite(r) || !Number.isFinite(p)) return false;

  try {
    const key = await derive(secret, saltHex, N, r, p, expectedHex.length / 2);
    return crypto.timingSafeEqual(key, Buffer.from(expectedHex, 'hex'));
  } catch {
    return false;
  }
}

/**
 * True when a successful login used an old-format hash, meaning the caller should
 * transparently re-save it with `hashSecret` so the account migrates itself.
 */
export function needsRehash(stored: string | null | undefined): boolean {
  if (!stored) return true;
  if (isLegacyHash(stored)) return true;
  const parts = stored.split('$');
  return Number(parts[1]) < SCRYPT_N;
}
