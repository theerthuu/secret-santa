'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import Avatar from '@/components/Avatar';
import Wheel from '@/components/Wheel';
import PhotoEditor from '@/components/PhotoEditor';
import type { EventPayload } from '@/lib/types';

type Codes = { id: string; name: string; code: string }[];

async function api(action: string, extra: Record<string, unknown> = {}) {
  const r = await fetch('/api/admin', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action, ...extra }),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || 'Request failed');
  return j;
}

export default function AdminPage() {
  const [authed, setAuthed] = useState<boolean | null>(null);
  const [data, setData] = useState<EventPayload | null>(null);
  const [password, setPassword] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [codes, setCodes] = useState<Codes | null>(null);
  const [newName, setNewName] = useState('');
  const [eventName, setEventName] = useState('');
  const [previewKey, setPreviewKey] = useState(0);
  const [results, setResults] = useState<{ giver: { name: string; photo_url: string | null }; recipient: { name: string; photo_url: string | null }; spun: boolean; done: boolean }[] | null>(null);
  const [resultsStarted, setResultsStarted] = useState(false);
  const [editor, setEditor] = useState<{ src: string; kind: 'group' | 'participant'; title: string; participantId?: string } | null>(null);

  const refresh = useCallback(async () => {
    const r = await fetch('/api/admin', { cache: 'no-store' });
    if (r.status === 401) {
      setAuthed(false);
      return;
    }
    const j = await r.json();
    setAuthed(true);
    setData(j);
    if (j.event) setEventName((n) => n || j.event.name);
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  // Live progress while the event is running
  useEffect(() => {
    if (data?.event?.status !== 'active') return;
    const t = setInterval(refresh, 8000);
    return () => clearInterval(t);
  }, [data?.event?.status, refresh]);

  async function run(fn: () => Promise<unknown>, ok?: string): Promise<boolean> {
    setBusy(true);
    setMsg('');
    let success = false;
    try {
      await fn();
      if (ok) setMsg(ok);
      await refresh();
      success = true;
    } catch (e) {
      setMsg('⚠️ ' + (e as Error).message);
    } finally {
      setBusy(false);
    }
    return success;
  }

  /* photo editor: opens for a freshly chosen file or for an already-uploaded photo */
  function openEditor(src: string, kind: 'group' | 'participant', title: string, participantId?: string) {
    setEditor({ src, kind, title, participantId });
  }
  function openEditorForFile(file: File, kind: 'group' | 'participant', title: string, participantId?: string) {
    openEditor(URL.createObjectURL(file), kind, title, participantId);
  }
  function closeEditor() {
    setEditor((e) => {
      if (e?.src.startsWith('blob:')) URL.revokeObjectURL(e.src);
      return null;
    });
  }
  async function saveEditor(file: File) {
    if (!editor) return;
    const ok = await run(() => upload(file, editor.kind, editor.participantId), editor.kind === 'group' ? 'Group photo updated.' : 'Photo updated.');
    if (ok) closeEditor();
  }

  async function login(e: React.FormEvent) {
    e.preventDefault();
    const r = await fetch('/api/admin/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password }),
    });
    if (r.ok) {
      setPassword('');
      setMsg('');
      refresh();
    } else setMsg('⚠️ ' + ((await r.json()).error || 'Login failed'));
  }

  async function upload(file: File, kind: 'group' | 'participant', participantId?: string) {
    // The editor already outputs an upright, cropped, resized JPEG (well under Vercel's 4.5 MB upload limit).
    const form = new FormData();
    form.set('file', file);
    form.set('kind', kind);
    if (participantId) form.set('participantId', participantId);
    const r = await fetch('/api/admin/upload', { method: 'POST', body: form });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || 'Upload failed');
  }

  if (authed === null) return <Shell>Loading…</Shell>;

  if (!authed) {
    return (
      <Shell>
        <form onSubmit={login} className="max-w-sm mx-auto space-y-4 mt-16">
          <h1 className="font-display text-3xl text-xgold text-center">Organiser login</h1>
          <input className="input" type="password" placeholder="Admin password" value={password} onChange={(e) => setPassword(e.target.value)} autoFocus />
          <button className="btn-gold w-full py-3">Sign in</button>
          {msg && <p className="text-red-300 text-sm text-center">{msg}</p>}
        </form>
      </Shell>
    );
  }

  const ev = data?.event;
  const draft = ev?.status === 'draft';

  if (!ev) {
    return (
      <Shell>
        <div className="max-w-md mx-auto mt-10 space-y-4">
          <h1 className="font-display text-3xl text-xgold">Create your Secret Santa</h1>
          <input className="input" placeholder="Event name (e.g. Friends Secret Santa 2026)" value={eventName} onChange={(e) => setEventName(e.target.value)} />
          <p className="text-snow/60 text-sm">It starts with six placeholder participants (Alex, Bella, Chris, Diya, Ethan, Fatima) that you can rename, replace and remove.</p>
          <button disabled={busy} className="btn-gold w-full py-3" onClick={() => run(() => api('createEvent', { name: eventName }))}>
            Create event
          </button>
          {msg && <p className="text-red-300 text-sm">{msg}</p>}
        </div>
      </Shell>
    );
  }

  const pending = (data?.participants ?? []).filter((p) => !p.draw_completed);
  const done = (data?.participants ?? []).filter((p) => p.draw_completed);

  return (
    <Shell>
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <h1 className="font-display text-3xl text-xgold">Organiser dashboard</h1>
        <div className="flex gap-2 text-sm">
          <a href="/" target="_blank" className="rounded-full border border-xgold/60 px-4 py-1.5 hover:bg-xgold/15">Preview homepage ↗</a>
          <button className="rounded-full border border-snow/30 px-4 py-1.5 hover:bg-snow/10" onClick={async () => { await fetch('/api/admin/login', { method: 'DELETE' }); setAuthed(false); }}>
            Sign out
          </button>
        </div>
      </div>

      {msg && <p className="mt-3 rounded-lg bg-forest/70 border border-xgold/40 px-4 py-2 text-sm">{msg}</p>}

      {/* Progress */}
      <Card title="Progress">
        <p className="text-xl font-semibold">
          {data!.completed} out of {data!.total} participants have completed their draw.
        </p>
        <div className="h-2.5 rounded-full bg-snow/10 mt-3 overflow-hidden">
          <div className="h-full bg-xgold transition-all" style={{ width: `${data!.total ? (data!.completed / data!.total) * 100 : 0}%` }} />
        </div>
        <p className="text-sm text-snow/60 mt-2">
          Status: <b className="text-xgold">{ev.status === 'draft' ? 'Ready, waiting for the first friend' : ev.status === 'active' ? 'Running' : 'Finished'}</b>.
        </p>
        <div className="grid sm:grid-cols-2 gap-4 mt-4 text-sm">
          <div>
            <p className="font-semibold text-xgold mb-1">Completed ({done.length})</p>
            {done.length ? done.map((p) => <p key={p.id}>✓ {p.name}</p>) : <p className="text-snow/50">Nobody yet</p>}
          </div>
          <div>
            <p className="font-semibold text-xgold mb-1">Not yet ({pending.length})</p>
            {pending.length ? pending.map((p) => <p key={p.id}>• {p.name}</p>) : <p className="text-snow/50">Everyone is done 🎉</p>}
          </div>
        </div>
      </Card>

      {/* Event details */}
      <Card title="Event details">
        <div className="flex gap-2">
          <input className="input" value={eventName} onChange={(e) => setEventName(e.target.value)} />
          <button disabled={busy} className="btn-gold px-5" onClick={() => run(() => api('updateEvent', { name: eventName }), 'Event name saved.')}>Save</button>
        </div>
        <div className="mt-4 flex items-center gap-4 flex-wrap">
          <div className="gold-frame rounded-xl overflow-hidden w-40 aspect-[16/10] bg-xgreen grid place-items-center shrink-0">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {ev.group_photo_url ? <img src={ev.group_photo_url} alt="Group" className="w-full h-full object-cover" /> : <span className="text-3xl">📷</span>}
          </div>
          <div className="flex gap-2 flex-wrap">
            <FilePick label={ev.group_photo_url ? 'Replace group photo' : 'Upload group photo'} disabled={busy}
              onFile={(f) => openEditorForFile(f, 'group', 'Group photo')} />
            {ev.group_photo_url && (
              <button disabled={busy} onClick={() => openEditor(ev.group_photo_url!, 'group', 'Group photo')}
                className="rounded-full border border-xgold/60 px-4 py-2 text-sm hover:bg-xgold/15">Crop &amp; rotate</button>
            )}
          </div>
        </div>
      </Card>

      {/* Participants */}
      <Card title={`Participants (${data!.total})`}>
        {!draft && <p className="text-sm text-xgold mb-3">🔒 The list is locked because the draw has started. Photos can still be changed.</p>}
        <ul className="divide-y divide-snow/10">
          {data!.participants.map((p) => (
            <ParticipantRow key={p.id} p={p} draft={!!draft} busy={busy}
              onRename={(name) => run(() => api('updateParticipant', { id: p.id, name }), 'Saved.')}
              onRemove={() => confirm(`Remove ${p.name}?`) && run(() => api('removeParticipant', { id: p.id }))}
              onPhoto={(f) => openEditorForFile(f, 'participant', `Photo for ${p.name}`, p.id)}
              onEdit={() => p.photo_url && openEditor(p.photo_url, 'participant', `Photo for ${p.name}`, p.id)} />
          ))}
        </ul>
        {draft && (
          <form className="flex gap-2 mt-4" onSubmit={(e) => { e.preventDefault(); if (newName.trim()) run(async () => { await api('addParticipant', { name: newName }); setNewName(''); }); }}>
            <input className="input" placeholder="Add a participant's name" value={newName} onChange={(e) => setNewName(e.target.value)} />
            <button disabled={busy} className="btn-gold px-5">Add</button>
          </form>
        )}
      </Card>

      {/* Access codes */}
      <Card title="Access codes (optional)">
        <p className="text-sm text-snow/70 mb-3">
          Codes stop anyone picking someone else&apos;s name. They are shown <b>once</b>, then only a secure hash is stored. Send each person their own code privately.
          {' '}{data!.participants.filter((p) => p.has_code).length}/{data!.total} participants currently have a code.
        </p>
        <div className="flex gap-2 flex-wrap">
          <button disabled={busy} className="btn-gold px-5 py-2" onClick={() => run(async () => { const j = await api('generateCodes'); setCodes(j.codes); }, 'New codes generated. Copy them now.')}>
            Generate / regenerate codes
          </button>
          <button disabled={busy} className="rounded-full border border-snow/30 px-5 py-2 text-sm hover:bg-snow/10" onClick={() => confirm('Remove all access codes?') && run(async () => { await api('clearCodes'); setCodes(null); })}>
            Remove codes
          </button>
        </div>
        {codes && (
          <div className="mt-4 rounded-xl bg-forest/80 border border-xgold/40 p-4">
            <table className="w-full text-sm">
              <tbody>
                {codes.map((c) => (
                  <tr key={c.id}><td className="py-1">{c.name}</td><td className="py-1 font-mono tracking-widest text-xgold text-right">{c.code}</td></tr>
                ))}
              </tbody>
            </table>
            <button className="mt-3 text-sm underline" onClick={() => navigator.clipboard.writeText(codes.map((c) => `${c.name}: ${c.code}`).join('\n'))}>Copy all</button>
          </div>
        )}
      </Card>

      {/* Results: organiser only, hidden until asked for */}
      <Card title="Results (organiser only)">
        <p className="text-sm text-snow/70 mb-3">
          Who is buying for whom. Hidden by default so you don&apos;t spoil your own surprise, and never shown to your friends.
        </p>
        {results === null ? (
          <button disabled={busy} className="btn-gold px-6 py-2.5" onClick={() => run(async () => {
            const j = await api('results');
            setResults(j.results);
            setResultsStarted(j.started);
          })}>
            Show results
          </button>
        ) : !resultsStarted ? (
          <>
            <p className="text-sm text-snow/80">No results yet. The draw is created automatically the moment the first friend presses Continue.</p>
            <button className="mt-3 text-sm underline" onClick={() => setResults(null)}>Close</button>
          </>
        ) : (
          <>
            <ul className="divide-y divide-snow/10">
              {results.map((r) => (
                <li key={r.giver.name} className="flex items-center gap-3 py-2.5 flex-wrap">
                  <Avatar name={r.giver.name} src={r.giver.photo_url} size={36} />
                  <span className="font-medium">{r.giver.name}</span>
                  <span className="text-xgold">buys for</span>
                  <Avatar name={r.recipient.name} src={r.recipient.photo_url} size={36} />
                  <span className="font-medium">{r.recipient.name}</span>
                  <span className="ml-auto text-xs text-xgold">{r.done ? '✓ finished' : r.spun ? 'spun' : 'not yet'}</span>
                </li>
              ))}
            </ul>
            <div className="mt-3 flex gap-4 text-sm">
              <button className="underline" onClick={() => navigator.clipboard?.writeText(results.map((r) => `${r.giver.name} -> ${r.recipient.name}`).join('\n'))}>Copy list</button>
              <button className="underline" onClick={() => setResults(null)}>Hide results</button>
            </div>
          </>
        )}
      </Card>

      {/* Reset */}
      <Card title="Start over">
        <p className="text-sm text-snow/70 mb-3">
          The draw starts by itself when the first friend presses Continue, and the list of friends locks at that moment. So finish adding names and photos first. Resetting erases all assignments and progress and unlocks the list.
        </p>
        <button disabled={busy || draft} className="rounded-full border border-red-400/70 text-red-300 px-6 py-2.5 hover:bg-red-500/10"
          onClick={() => confirm('Reset the event? ALL assignments and progress will be deleted. This cannot be undone.') && run(async () => { await api('reset', { confirm: true }); setResults(null); }, 'Event reset.')}>
          Reset event…
        </button>
        {draft && <p className="text-xs text-snow/50 mt-2">Nothing to reset yet: the draw hasn&apos;t started.</p>}
      </Card>

      {/* Wheel preview (demo only, never touches real assignments) */}
      <Card title="Wheel preview (demo only)">
        <p className="text-sm text-snow/70 mb-3">This spin is random and not saved. It just shows how the wheel looks with your photos.</p>
        {data!.participants.length >= 3 ? (
          <div key={previewKey}>
            <Wheel
              people={data!.participants.slice(1)}
              spin={async () => data!.participants.slice(1)[Math.floor(Math.random() * (data!.participants.length - 1))].id}
              onDone={() => {}}
              buttonLabel="Preview spin"
            />
            <button className="block mx-auto mt-4 text-sm underline" onClick={() => setPreviewKey((k) => k + 1)}>Reset preview</button>
          </div>
        ) : <p className="text-snow/50 text-sm">Add at least three participants to preview the wheel.</p>}
      </Card>
      {editor && (
        <PhotoEditor
          key={editor.src}
          src={editor.src}
          shape={editor.kind === 'group' ? 'wide' : 'circle'}
          title={editor.title}
          saving={busy}
          error={msg.startsWith('⚠️') ? msg : ''}
          onSave={saveEditor}
          onCancel={closeEditor}
        />
      )}
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return <main className="mx-auto max-w-3xl px-4 pt-16 pb-10 space-y-6">{children}</main>;
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-xgold/40 bg-forest/60 p-5 mt-6">
      <h2 className="font-display text-xl text-xgold mb-3">{title}</h2>
      {children}
    </section>
  );
}

function FilePick({ label, onFile, disabled }: { label: string; onFile: (f: File) => void; disabled?: boolean }) {
  const ref = useRef<HTMLInputElement>(null);
  return (
    <>
      <input ref={ref} type="file" accept="image/jpeg,image/png,image/webp,image/gif" className="hidden"
        onChange={(e) => { const f = e.target.files?.[0]; if (f) onFile(f); e.target.value = ''; }} />
      <button disabled={disabled} className="rounded-full border border-xgold/60 px-4 py-2 text-sm hover:bg-xgold/15" onClick={() => ref.current?.click()}>{label}</button>
    </>
  );
}

function ParticipantRow({ p, draft, busy, onRename, onRemove, onPhoto, onEdit }: {
  p: EventPayload['participants'][number]; draft: boolean; busy: boolean;
  onRename: (n: string) => void; onRemove: () => void; onPhoto: (f: File) => void; onEdit: () => void;
}) {
  const [name, setName] = useState(p.name);
  useEffect(() => setName(p.name), [p.name]);
  return (
    <li className="flex items-center gap-3 py-3 flex-wrap">
      <Avatar name={p.name} src={p.photo_url} size={48} />
      <input className="input flex-1 min-w-[140px]" value={name} disabled={!draft} onChange={(e) => setName(e.target.value)}
        onBlur={() => draft && name.trim() && name !== p.name && onRename(name)} />
      <FilePick label={p.photo_url ? 'Change photo' : 'Add photo'} disabled={busy} onFile={onPhoto} />
      {p.photo_url && (
        <button disabled={busy} onClick={onEdit} title="Crop, zoom or rotate" aria-label={`Crop or rotate ${p.name}'s photo`}
          className="rounded-full border border-xgold/60 px-4 py-2 text-sm hover:bg-xgold/15">Crop &amp; rotate</button>
      )}
      {draft && <button disabled={busy} onClick={onRemove} className="text-red-300 text-sm hover:underline">Remove</button>}
      {p.has_code && <span title="Has an access code" className="text-xs text-xgold">🔑</span>}
      {p.draw_completed && <span className="text-xs text-xgold">✓ done</span>}
    </li>
  );
}
