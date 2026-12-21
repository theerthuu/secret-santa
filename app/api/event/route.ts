import { NextResponse } from 'next/server';
import { loadEventPayload } from '@/lib/supabase';

export const dynamic = 'force-dynamic';

/** Public event info. Never contains assignments or access-code hashes. */
export async function GET() {
  try {
    return NextResponse.json(await loadEventPayload());
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
