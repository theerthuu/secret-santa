import { NextRequest, NextResponse } from 'next/server';
import { ADMIN_COOKIE, clearCookie, safeEqual, setCookie, signToken } from '@/lib/auth';

export const dynamic = 'force-dynamic';

const TTL = 60 * 60 * 8;

export async function POST(req: NextRequest) {
  const { password } = await req.json().catch(() => ({}));
  const expected = process.env.ADMIN_PASSWORD;
  if (!expected) return NextResponse.json({ error: 'ADMIN_PASSWORD is not configured.' }, { status: 500 });
  if (typeof password !== 'string' || !safeEqual(password, expected)) {
    await new Promise((r) => setTimeout(r, 600)); // small brute-force slowdown
    return NextResponse.json({ error: 'Wrong password.' }, { status: 401 });
  }
  const res = NextResponse.json({ ok: true });
  setCookie(res, ADMIN_COOKIE, signToken({ admin: true }, TTL), TTL);
  return res;
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  clearCookie(res, ADMIN_COOKIE);
  return res;
}
