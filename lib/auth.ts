import crypto from 'crypto';
import { cookies } from 'next/headers';
import type { NextResponse } from 'next/server';

export const SESSION_COOKIE = 'ss_session';
export const ADMIN_COOKIE = 'ss_admin';

function secret(): string {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 16) throw new Error('SESSION_SECRET is missing or too short.');
  return s;
}

const b64 = (s: string) => Buffer.from(s).toString('base64url');

function hmac(data: string) {
  return crypto.createHmac('sha256', secret()).update(data).digest('base64url');
}

export function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && crypto.timingSafeEqual(ab, bb);
}

/** Signed, expiring token: base64(payload).signature */
export function signToken(payload: Record<string, unknown>, ttlSeconds: number): string {
  const body = b64(JSON.stringify({ ...payload, exp: Math.floor(Date.now() / 1000) + ttlSeconds }));
  return `${body}.${hmac(body)}`;
}

export function verifyToken<T extends Record<string, unknown>>(token: string | undefined): (T & { exp: number }) | null {
  if (!token) return null;
  const [body, sig] = token.split('.');
  if (!body || !sig || !safeEqual(sig, hmac(body))) return null;
  try {
    const payload = JSON.parse(Buffer.from(body, 'base64url').toString());
    if (typeof payload.exp !== 'number' || payload.exp < Date.now() / 1000) return null;
    return payload;
  } catch {
    return null;
  }
}

export function setCookie(res: NextResponse, name: string, value: string, maxAgeSeconds: number) {
  res.cookies.set(name, value, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: maxAgeSeconds,
  });
}

export function clearCookie(res: NextResponse, name: string) {
  res.cookies.set(name, '', { httpOnly: true, path: '/', maxAge: 0 });
}

export async function getParticipantSession() {
  const store = await cookies();
  return verifyToken<{ pid: string; eid: string }>(store.get(SESSION_COOKIE)?.value);
}

export async function isAdmin(): Promise<boolean> {
  const store = await cookies();
  return verifyToken<{ admin: boolean }>(store.get(ADMIN_COOKIE)?.value)?.admin === true;
}

/* ---- Participant access codes (stored hashed with scrypt) ---- */

const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // no 0/O/1/I/L

export function generateCode(length = 6): string {
  let out = '';
  for (let i = 0; i < length; i++) out += CODE_ALPHABET[crypto.randomInt(0, CODE_ALPHABET.length)];
  return out;
}

export function hashCode(code: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(code.trim().toUpperCase(), salt, 32).toString('hex');
  return `${salt}:${hash}`;
}

export function checkCode(code: string, stored: string): boolean {
  const [salt, hash] = stored.split(':');
  if (!salt || !hash) return false;
  const candidate = crypto.scryptSync(code.trim().toUpperCase(), salt, 32).toString('hex');
  return safeEqual(candidate, hash);
}
