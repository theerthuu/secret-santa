import { NextRequest, NextResponse } from 'next/server';
import { db, ensureStarted, getCurrentEvent } from '@/lib/supabase';
import { checkCode, setCookie, signToken, SESSION_COOKIE } from '@/lib/auth';

export const dynamic = 'force-dynamic';

const SESSION_TTL = 60 * 60 * 24 * 14; // 14 days

/** Body: { participantId, code? }. Starts a signed session cookie for ONE participant. */
export async function POST(req: NextRequest) {
  const { participantId, code } = await req.json().catch(() => ({}));
  if (typeof participantId !== 'string') return NextResponse.json({ error: 'Choose who you are.' }, { status: 400 });

  const event = await getCurrentEvent();
  if (!event) return NextResponse.json({ error: 'No event has been set up yet.' }, { status: 404 });
  const { data: p } = await db()
    .from('participants')
    .select('id, name, photo_url, access_code_hash, draw_completed')
    .eq('id', participantId)
    .eq('event_id', event.id)
    .maybeSingle();
  if (!p) return NextResponse.json({ error: 'Participant not found.' }, { status: 404 });
  if (p.draw_completed) return NextResponse.json({ error: 'You have already completed your draw.' }, { status: 403 });

  if (p.access_code_hash) {
    if (typeof code !== 'string' || !checkCode(code, p.access_code_hash)) {
      return NextResponse.json({ error: 'That access code is not correct.' }, { status: 401 });
    }
  }

  // First friend in starts the draw for everyone (generates the secret assignments once).
  const started = await ensureStarted(event.id);
  if (!started.ok) return NextResponse.json({ error: started.error }, { status: 409 });

  const res = NextResponse.json({ ok: true });
  setCookie(res, SESSION_COOKIE, signToken({ pid: p.id, eid: event.id }, SESSION_TTL), SESSION_TTL);
  return res;
}
