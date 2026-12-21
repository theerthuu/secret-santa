import { NextResponse } from 'next/server';
import { db } from '@/lib/supabase';
import { clearCookie, getParticipantSession, SESSION_COOKIE } from '@/lib/auth';

export const dynamic = 'force-dynamic';

/** "Finish & Hide Result": marks the draw complete, ends the session so the device is ready for the next person. */
export async function POST() {
  const session = await getParticipantSession();
  if (!session) return NextResponse.json({ error: 'Session expired.' }, { status: 401 });

  const { data: a } = await db()
    .from('assignments')
    .select('revealed_at')
    .eq('event_id', session.eid)
    .eq('giver_id', session.pid)
    .maybeSingle();
  if (!a?.revealed_at) return NextResponse.json({ error: 'You have not spun the wheel yet.' }, { status: 409 });

  await db().from('participants').update({ draw_completed: true }).eq('id', session.pid).eq('event_id', session.eid);

  const { count } = await db()
    .from('participants')
    .select('id', { count: 'exact', head: true })
    .eq('event_id', session.eid)
    .eq('draw_completed', false);
  const allDone = (count ?? 1) === 0;
  if (allDone) await db().from('events').update({ status: 'completed' }).eq('id', session.eid);

  const res = NextResponse.json({ ok: true, allDone });
  clearCookie(res, SESSION_COOKIE);
  return res;
}
