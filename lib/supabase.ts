import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { randomDerangement } from './derangement';

let client: SupabaseClient | null = null;

/** Server-side client using the service-role key. Import ONLY from API routes. */
export function db(): SupabaseClient {
  if (!client) {
    const url = process.env.SUPABASE_URL;
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !key) throw new Error('SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY are not set.');
    client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  }
  return client;
}

export const BUCKET = 'photos';

/** The app manages one current event: the most recently created one. */
export async function getCurrentEvent() {
  const { data, error } = await db()
    .from('events')
    .select('id, name, group_photo_url, status')
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  return data as { id: string; name: string; group_photo_url: string | null; status: 'draft' | 'active' | 'completed' } | null;
}

export async function loadEventPayload() {
  const event = await getCurrentEvent();
  if (!event) return { event: null, participants: [], completed: 0, total: 0 };
  const { data, error } = await db()
    .from('participants')
    .select('id, name, photo_url, access_code_hash, draw_completed')
    .eq('event_id', event.id)
    .order('name');
  if (error) throw error;
  // The hash itself is never sent to the browser, only whether a code exists.
  const participants = (data ?? []).map((p) => ({
    id: p.id as string,
    name: p.name as string,
    photo_url: p.photo_url as string | null,
    draw_completed: p.draw_completed as boolean,
    has_code: !!p.access_code_hash,
  }));
  return {
    event,
    participants,
    completed: participants.filter((p) => p.draw_completed).length,
    total: participants.length,
  };
}

/**
 * Starts the draw automatically (no organiser button). Called the first time any friend continues.
 * Generates the ONE secret assignment for the whole group and locks the participant list.
 * The draft -> active flip is atomic, so simultaneous first requests can only generate it once.
 */
export async function ensureStarted(eventId: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const sb = db();
  const { data: ev } = await sb.from('events').select('status').eq('id', eventId).single();
  if (!ev) return { ok: false, error: 'Event not found.' };
  if (ev.status !== 'draft') return { ok: true };

  const { data: ps } = await sb.from('participants').select('id').eq('event_id', eventId);
  const ids = (ps ?? []).map((p) => p.id as string);
  if (ids.length < 3) return { ok: false, error: 'The organiser is still adding friends. Please check back soon!' };

  const { data: flipped } = await sb
    .from('events')
    .update({ status: 'active' })
    .eq('id', eventId)
    .eq('status', 'draft')
    .select('id');
  if (!flipped?.length) return { ok: true }; // another request is generating it right now

  const map = randomDerangement(ids);
  const rows = Object.entries(map).map(([giver_id, recipient_id]) => ({ event_id: eventId, giver_id, recipient_id }));
  const { error } = await sb.from('assignments').insert(rows);
  if (error) {
    await sb.from('events').update({ status: 'draft' }).eq('id', eventId);
    return { ok: false, error: error.message };
  }
  return { ok: true };
}
