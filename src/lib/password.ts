import { createHash, randomBytes, scrypt, timingSafeEqual } from 'crypto';

// Admin passwords are stored as "scrypt$<salt>$<hash>" (base64url). Accounts made before this was added
// still hold the password as plain text until it is changed on /admin/password.

const PREFIX = 'scrypt$';
const KEY_LENGTH = 64;

function scryptAsync(password: string, salt: Buffer, keyLength: number) {
  return new Promise<Buffer>((resolve, reject) => {
    scrypt(password, salt, keyLength, (error, key) => (error ? reject(error) : resolve(key)));
  });
}

/** True when the stored value is a hash made by hashPassword (not an old plain-text password). */
export function isPasswordHash(stored: string) {
  return stored.startsWith(PREFIX);
}

export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  const hash = await scryptAsync(password, salt, KEY_LENGTH);
  return `${PREFIX}${salt.toString('base64url')}$${hash.toString('base64url')}`;
}

/** Compares two strings in constant time, whatever their lengths. */
export function safeEqual(a: string, b: string) {
  const digest = (s: string) => createHash('sha256').update(s).digest();
  return timingSafeEqual(digest(a), digest(b));
}

/** Checks a password against a stored hash, or against an old plain-text password. */
export async function verifyPassword(password: string, stored: string) {
  if (!isPasswordHash(stored)) return safeEqual(password, stored);
  const [salt, hash] = stored.slice(PREFIX.length).split('$');
  if (!salt || !hash) return false;
  const expected = Buffer.from(hash, 'base64url');
  if (expected.length !== KEY_LENGTH) return false;
  const actual = await scryptAsync(password, Buffer.from(salt, 'base64url'), KEY_LENGTH);
  return timingSafeEqual(actual, expected);
}

/** Rules for a new admin password. Returns a message for the owner, or null when it is fine. */
export function newPasswordProblem(password: string) {
  if (password.length < 10) return 'Use at least 10 characters.';
  if (password.length > 200) return 'Use at most 200 characters.';
  if (!password.trim()) return 'The password cannot be only spaces.';
  return null;
}
