import { NextResponse } from 'next/server';
import { db, getCurrentEvent } from '@/lib/supabase';
import { getParticipantSession } from '@/lib/auth';

export const dynamic = 'force-dynamic';

/**
 * Reveals the signed-in participant's PREDETERMINED recipient (generated once when the admin started
 * the event). Nothing is re-randomised per spin, so spinning twice, refreshing, or spinning from two
 * devices at once always yields the same person and can never create a duplicate or a self-assignment.
 */
export async function POST() {
  const session = await getParticipantSession();
  if (!session) return NextResponse.json({ error: 'Please choose who you are first.' }, { status: 401 });

  const event = await getCurrentEvent();
  if (!event || event.id !== session.eid || event.status !== 'active') {
    return NextResponse.json({ error: 'The draw is not open.' }, { status: 409 });
  }

  const { data: me } = await db()
    .from('participants')
    .select('id, draw_completed')
    .eq('id', session.pid)
    .eq('event_id', event.id)
    .maybeSingle();
  if (!me) return NextResponse.json({ error: 'Participant not found.' }, { status: 404 });
  if (me.draw_completed) return NextResponse.json({ error: 'You have already completed your draw.' }, { status: 403 });

  let a: { recipient_id: string; revealed_at: string | null } | null = null;
  for (let i = 0; i < 6 && !a; i++) {
    const r = await db()
      .from('assignments')
      .select('recipient_id, revealed_at')
      .eq('event_id', event.id)
      .eq('giver_id', me.id)
      .maybeSingle();
    a = r.data;
    if (!a) await new Promise((res) => setTimeout(res, 300));
  }
  if (!a) return NextResponse.json({ error: 'No assignment found. Ask the organiser.' }, { status: 500 });

  // Idempotent timestamp: only set the first time (concurrent calls are harmless).
  if (!a.revealed_at) {
    await db()
      .from('assignments')
      .update({ revealed_at: new Date().toISOString() })
      .eq('event_id', event.id)
      .eq('giver_id', me.id)
      .is('revealed_at', null);
  }

  const { data: recipient } = await db()
    .from('participants')
    .select('id, name, photo_url')
    .eq('id', a.recipient_id)
    .single();
  return NextResponse.json({ recipient });
}
