import { NextRequest, NextResponse } from 'next/server';
import { db, ensureStarted, getCurrentEvent, loadEventPayload } from '@/lib/supabase';
import { generateCode, hashCode, isAdmin } from '@/lib/auth';

export const dynamic = 'force-dynamic';

const DEFAULT_NAMES = ['Alex', 'Bella', 'Chris', 'Diya', 'Ethan', 'Fatima'];

const bad = (error: string, status = 400) => NextResponse.json({ error }, { status });

/** Admin state. Progress and completion only: assignments are never returned. */
export async function GET() {
  if (!(await isAdmin())) return bad('Unauthorized', 401);
  // First sign-in: create the event with placeholder friends so the organiser can start editing straight away.
  if (!(await getCurrentEvent())) {
    const { data: ev, error } = await db().from('events').insert({ name: 'Secret Santa' }).select('id').single();
    if (error) return bad(error.message, 500);
    await db().from('participants').insert(DEFAULT_NAMES.map((name) => ({ event_id: ev.id, name })));
  }
  return NextResponse.json(await loadEventPayload());
}

export async function POST(req: NextRequest) {
  if (!(await isAdmin())) return bad('Unauthorized', 401);
  const body = await req.json().catch(() => ({}));
  const action = body.action as string;
  const sb = db();

  if (action === 'createEvent') {
    const name = String(body.name ?? '').trim() || 'Secret Santa';
    const { data: ev, error } = await sb.from('events').insert({ name }).select('id').single();
    if (error) return bad(error.message, 500);
    const names: string[] = Array.isArray(body.names) && body.names.length ? body.names : DEFAULT_NAMES;
    const rows = names.map((n) => ({ event_id: ev.id, name: String(n).trim() })).filter((r) => r.name);
    await sb.from('participants').insert(rows);
    return NextResponse.json({ ok: true });
  }

  const event = await getCurrentEvent();
  if (!event) return bad('Create an event first.', 404);

  const requireDraft = () => (event.status === 'draft' ? null : bad('The participant list is locked once the event has started.', 409));

  switch (action) {
    case 'updateEvent': {
      const name = String(body.name ?? '').trim();
      if (!name) return bad('Event name is required.');
      await sb.from('events').update({ name }).eq('id', event.id);
      break;
    }
    case 'addParticipant': {
      const locked = requireDraft();
      if (locked) return locked;
      const name = String(body.name ?? '').trim();
      if (!name) return bad('Name is required.');
      await sb.from('participants').insert({ event_id: event.id, name });
      break;
    }
    case 'updateParticipant': {
      const locked = requireDraft();
      if (locked) return locked;
      const name = String(body.name ?? '').trim();
      if (!name) return bad('Name is required.');
      await sb.from('participants').update({ name }).eq('id', body.id).eq('event_id', event.id);
      break;
    }
    case 'removeParticipant': {
      const locked = requireDraft();
      if (locked) return locked;
      await sb.from('participants').delete().eq('id', body.id).eq('event_id', event.id);
      break;
    }
    case 'generateCodes': {
      // Plain codes are returned ONCE here for the organiser to share. Only hashes are stored.
      const { data: ps } = await sb.from('participants').select('id, name').eq('event_id', event.id).order('name');
      const codes: { id: string; name: string; code: string }[] = [];
      for (const p of ps ?? []) {
        const code = generateCode();
        await sb.from('participants').update({ access_code_hash: hashCode(code) }).eq('id', p.id);
        codes.push({ id: p.id, name: p.name, code });
      }
      return NextResponse.json({ ok: true, codes });
    }
    case 'clearCodes': {
      await sb.from('participants').update({ access_code_hash: null }).eq('event_id', event.id);
      break;
    }
    case 'start': {
      // Normally unnecessary: the draw starts by itself when the first friend continues.
      const r = await ensureStarted(event.id);
      if (!r.ok) return bad(r.error, 409);
      break;
    }
    case 'results': {
      // ORGANISER ONLY (admin cookie checked above). Never exposed to participants.
      if (event.status === 'draft') return NextResponse.json({ ok: true, results: [], started: false });
      const { data: a } = await sb.from('assignments').select('giver_id, recipient_id, revealed_at').eq('event_id', event.id);
      const { data: ps } = await sb.from('participants').select('id, name, photo_url, draw_completed').eq('event_id', event.id);
      const byId = new Map((ps ?? []).map((p) => [p.id as string, p]));
      const results = (a ?? [])
        .map((r) => {
          const g = byId.get(r.giver_id as string);
          const t = byId.get(r.recipient_id as string);
          return {
            giver: { name: g?.name as string, photo_url: (g?.photo_url ?? null) as string | null },
            recipient: { name: t?.name as string, photo_url: (t?.photo_url ?? null) as string | null },
            spun: !!r.revealed_at,
            done: !!g?.draw_completed,
          };
        })
        .sort((x, y) => x.giver.name.localeCompare(y.giver.name));
      return NextResponse.json({ ok: true, results, started: true });
    }
    case 'reset': {
      if (body.confirm !== true) return bad('Confirmation required.');
      await sb.from('assignments').delete().eq('event_id', event.id);
      await sb.from('participants').update({ draw_completed: false }).eq('event_id', event.id);
      await sb.from('events').update({ status: 'draft' }).eq('id', event.id);
      break;
    }
    default:
      return bad('Unknown action.');
  }
  return NextResponse.json({ ok: true });
}
