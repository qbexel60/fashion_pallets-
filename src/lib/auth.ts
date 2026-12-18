import { createHash, createHmac } from 'crypto';
import { cache } from 'react';
import { cookies } from 'next/headers';
import prisma from './prisma';
import { hashPassword, isPasswordHash, safeEqual, verifyPassword } from './password';

// Admin sessions are signed cookies: "v1.<userId>.<expires>.<signature>". The signature covers the user's
// current stored password, so changing the password ends every other session. Nothing in the cookie can be
// guessed or forged without the server's signing key.

export const SESSION_COOKIE = 'admin_session';
export const SESSION_MAX_AGE = 30 * 24 * 60 * 60; // 30 days, in seconds

export type AdminSession = {
  id: string;
  name: string;
  /** True while the account still has its old plain-text password from the setup script. */
  usesOldPassword: boolean;
};

type StoredUser = { id: string; name: string; password: string };

const OBJECT_ID = /^[0-9a-f]{24}$/i;

// The signing key. ADMIN_SESSION_SECRET (32+ characters) is used when it is set. Otherwise the key is derived
// from DATABASE_URL, which is secret and always present wherever the admin panel can run.
function signingKey() {
  const secret = process.env.ADMIN_SESSION_SECRET;
  const source = secret && secret.length >= 32 ? secret : process.env.DATABASE_URL;
  return source ? createHash('sha256').update(`fashion-palette-admin-session:${source}`).digest() : null;
}

function passwordStamp(storedPassword: string) {
  return createHash('sha256').update(storedPassword).digest('base64url');
}

function sign(key: Buffer, userId: string, expires: number, storedPassword: string) {
  return createHmac('sha256', key)
    .update(`v1.${userId}.${expires}.${passwordStamp(storedPassword)}`)
    .digest('base64url');
}

function createSessionToken(user: StoredUser) {
  const key = signingKey();
  if (!key) throw new Error('Admin sessions need DATABASE_URL or ADMIN_SESSION_SECRET');
  const expires = Math.floor(Date.now() / 1000) + SESSION_MAX_AGE;
  return `v1.${user.id}.${expires}.${sign(key, user.id, expires, user.password)}`;
}

/** Puts a new signed session cookie for this user on the response. */
export async function startAdminSession(user: StoredUser) {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, createSessionToken(user), {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: SESSION_MAX_AGE,
  });
}

export async function endAdminSession() {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE);
}

// Cached per request, so a page and its layout share one database lookup.
export const getAdminSession = cache(async (): Promise<AdminSession | null> => {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (!token) return null;

  const [version, userId, expiresText, signature] = token.split('.');
  const expires = Number(expiresText);
  if (version !== 'v1' || !OBJECT_ID.test(userId ?? '') || !signature) return null;
  if (!Number.isInteger(expires) || expires * 1000 <= Date.now()) return null;

  const key = signingKey();
  if (!key) return null;

  try {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user || !safeEqual(signature, sign(key, user.id, expires, user.password))) return null;
    return { id: user.id, name: user.name, usesOldPassword: !isPasswordHash(user.password) };
  } catch (error) {
    console.error('Admin session check failed:', error);
    return null;
  }
});

export async function requireAdmin() {
  const session = await getAdminSession();
  if (!session) {
    throw new Error('Unauthorized');
  }
  return session;
}

/** Returns the user when the name and password match. Throws when the database cannot be reached. */
export async function verifyAdminCredentials(name: string, password: string) {
  const user = await prisma.user.findFirst({ where: { name } });
  if (!user || !(await verifyPassword(password, user.password))) return null;
  return user;
}

/**
 * Changes the password of the given admin. Returns false when the current password is wrong.
 * Sessions signed for the old password stop working; the caller starts a new one for this device.
 */
export async function changeAdminPassword(userId: string, currentPassword: string, newPassword: string) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user || !(await verifyPassword(currentPassword, user.password))) return null;
  return prisma.user.update({ where: { id: user.id }, data: { password: await hashPassword(newPassword) } });
}

/** A short pause after a failed attempt, to slow down password guessing. */
export function failedAttemptDelay() {
  return new Promise((resolve) => setTimeout(resolve, 800));
}
