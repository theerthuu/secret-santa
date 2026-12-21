import { NextRequest, NextResponse } from 'next/server';
import { BUCKET, db, getCurrentEvent } from '@/lib/supabase';
import { isAdmin } from '@/lib/auth';

export const dynamic = 'force-dynamic';

const MAX_BYTES = 4 * 1024 * 1024; // Vercel functions accept at most ~4.5 MB; the browser sends a resized JPEG
const EXT: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif' };

/** multipart form: kind = 'group' | 'participant', participantId (for participant), file. The admin page straightens and resizes the image in the browser before sending it. */
export async function POST(req: NextRequest) {
  if (!(await isAdmin())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const event = await getCurrentEvent();
  if (!event) return NextResponse.json({ error: 'Create an event first.' }, { status: 404 });

  const form = await req.formData();
  const file = form.get('file');
  const kind = form.get('kind');
  if (!(file instanceof File)) return NextResponse.json({ error: 'No file received.' }, { status: 400 });
  const ext = EXT[file.type];
  if (!ext) return NextResponse.json({ error: 'Please upload a JPG, PNG, WebP or GIF image.' }, { status: 400 });
  if (file.size > MAX_BYTES) return NextResponse.json({ error: 'Image must be 4 MB or smaller.' }, { status: 400 });

  const sb = db();
  const pid = kind === 'participant' ? String(form.get('participantId') ?? '') : 'group';
  if (kind === 'participant') {
    const { data: p } = await sb.from('participants').select('id').eq('id', pid).eq('event_id', event.id).maybeSingle();
    if (!p) return NextResponse.json({ error: 'Participant not found.' }, { status: 404 });
  } else if (kind !== 'group') {
    return NextResponse.json({ error: 'Invalid kind.' }, { status: 400 });
  }

  const path = `${event.id}/${pid}-${Date.now()}.${ext}`;
  const { error } = await sb.storage.from(BUCKET).upload(path, Buffer.from(await file.arrayBuffer()), {
    contentType: file.type,
    upsert: false,
  });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  const url = sb.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;

  if (kind === 'group') await sb.from('events').update({ group_photo_url: url }).eq('id', event.id);
  else await sb.from('participants').update({ photo_url: url }).eq('id', pid).eq('event_id', event.id);

  return NextResponse.json({ ok: true, url });
}
