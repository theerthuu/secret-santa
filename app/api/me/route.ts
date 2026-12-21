import { NextResponse } from 'next/server';
import { db } from '@/lib/supabase';
import { getParticipantSession } from '@/lib/auth';

export const dynamic = 'force-dynamic';

/**
 * Returns ONLY the signed-in participant's own state. If they already spun but have not pressed
 * "Finish & Hide Result", their own recipient is returned so a refresh doesn't lose the reveal.
 */
export async function GET() {
  const session = await getParticipantSession();
  if (!session) return NextResponse.json({ participant: null });

  const { data: me } = await db()
    .from('participants')
    .select('id, name, photo_url, draw_completed')
    .eq('id', session.pid)
    .eq('event_id', session.eid)
    .maybeSingle();
  if (!me || me.draw_completed) return NextResponse.json({ participant: null });

  const { data: a } = await db()
    .from('assignments')
    .select('recipient_id, revealed_at')
    .eq('event_id', session.eid)
    .eq('giver_id', me.id)
    .maybeSingle();

  let recipient = null;
  if (a?.revealed_at) {
    const { data: r } = await db().from('participants').select('id, name, photo_url').eq('id', a.recipient_id).single();
    recipient = r;
  }
  return NextResponse.json({ participant: me, recipient });
}
