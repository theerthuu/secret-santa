'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import Snow from '@/components/Snow';
import Lights from '@/components/Lights';
import Avatar from '@/components/Avatar';
import ParticipantSelect from '@/components/ParticipantSelect';
import Wheel from '@/components/Wheel';
import Reveal from '@/components/Reveal';
import Completion from '@/components/Completion';
import type { EventPayload, Person } from '@/lib/types';

type Step = 'home' | 'wheel' | 'reveal';

export default function Home() {
  const [data, setData] = useState<EventPayload | null>(null);
  const [loadError, setLoadError] = useState('');
  const [step, setStep] = useState<Step>('home');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [me, setMe] = useState<Person | null>(null);
  const [recipient, setRecipient] = useState<Person | null>(null);
  const [finishing, setFinishing] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/event', { cache: 'no-store' });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Could not load the event.');
      setData(json);
    } catch (e) {
      setLoadError((e as Error).message);
    }
  }, []);

  // On load (and refresh): restore this device's own session, so a refresh never loses a reveal or re-draws.
  useEffect(() => {
    (async () => {
      await load();
      try {
        const r = await fetch('/api/me', { cache: 'no-store' });
        const j = await r.json();
        if (j.participant) {
          setMe(j.participant);
          setSelectedId(j.participant.id);
          if (j.recipient) {
            setRecipient(j.recipient);
            setStep('reveal');
          }
        }
      } catch {
        /* ignore */
      }
    })();
  }, [load]);

  const selected = useMemo(() => data?.participants.find((p) => p.id === selectedId) ?? null, [data, selectedId]);
  const needsCode = !!selected?.has_code && me?.id !== selected.id;

  async function onContinue() {
    if (!selected) return;
    setError('');
    setBusy(true);
    try {
      if (me?.id !== selected.id) {
        const r = await fetch('/api/identify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ participantId: selected.id, code: needsCode ? code : undefined }),
        });
        const j = await r.json();
        if (!r.ok) throw new Error(j.error || 'Something went wrong.');
      }
      const m = await (await fetch('/api/me', { cache: 'no-store' })).json();
      if (!m.participant) throw new Error('Could not start your session.');
      setMe(m.participant);
      if (m.recipient) {
        setRecipient(m.recipient);
        setStep('reveal');
      } else {
        setStep('wheel');
      }
    } catch (e) {
      setError((e as Error).message);
      load();
    } finally {
      setBusy(false);
    }
  }

  async function spin(): Promise<string> {
    const r = await fetch('/api/spin', { method: 'POST' });
    const j = await r.json();
    if (!r.ok) throw new Error(j.error || 'Could not spin the wheel.');
    setRecipient(j.recipient);
    return j.recipient.id as string;
  }

  async function finish() {
    setFinishing(true);
    try {
      await fetch('/api/complete', { method: 'POST' });
    } finally {
      // Clear everything sensitive from the visible interface and return to the start.
      setRecipient(null);
      setMe(null);
      setSelectedId(null);
      setCode('');
      setStep('home');
      setFinishing(false);
      load();
    }
  }

  if (loadError) {
    return <Centered>⚠️ {loadError}</Centered>;
  }
  if (!data) return <Centered>🎄 Loading…</Centered>;
  if (!data.event) return <Centered>The organiser hasn&apos;t set up the Secret Santa yet. Please check back soon!</Centered>;

  const allDone = data.event.status === 'completed' || (data.total > 0 && data.completed === data.total);
  if (allDone && step === 'home') {
    return <Completion groupPhoto={data.event.group_photo_url} eventName={data.event.name} />;
  }

  if (step === 'reveal' && recipient) {
    return <Reveal recipient={recipient} onFinish={finish} finishing={finishing} />;
  }

  if (step === 'wheel' && me) {
    const wheelPeople: Person[] = data.participants
      .filter((p) => p.id !== me.id)
      .map(({ id, name, photo_url }) => ({ id, name, photo_url }));
    return (
      <main className="relative min-h-screen overflow-hidden flex flex-col items-center px-4 pt-16 pb-12">
        <Snow />
        <Lights className="absolute top-0 left-0 right-0 px-2" count={16} />
        <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col items-center text-center">
          <Avatar name={me.name} src={me.photo_url} size={72} className="!border-4" />
          <p className="mt-2 font-semibold">{me.name}</p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-xgold mt-4 mb-8">Who will you surprise this Christmas?</h1>
        </motion.div>
        <Wheel
          people={wheelPeople}
          spin={spin}
          onDone={() => setStep('reveal')}
        />
      </main>
    );
  }

  /* ---------- Homepage ---------- */
  const started = data.event.status !== 'draft' || data.total >= 3;
  return (
    <main className="relative min-h-screen overflow-x-hidden pb-14">
      <Snow />
      <Lights className="px-2 pt-1" count={18} />
      <div className="mx-auto max-w-2xl px-4">
        <motion.header initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }} className="text-center pt-12 pb-5">
          <p className="text-xgold tracking-[0.3em] text-xs uppercase">🎄 {data.event.name} 🎄</p>
          <h1 className="font-display text-5xl sm:text-6xl font-extrabold mt-1" style={{ textShadow: '0 0 28px rgba(217,174,85,0.45)' }}>
            Secret Santa
          </h1>
        </motion.header>

        <motion.div initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.1 }}
          className="gold-frame rounded-2xl overflow-hidden aspect-[16/10] bg-xgreen relative">
          {data.event.group_photo_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={data.event.group_photo_url} alt="The whole group" className="w-full h-full object-cover" />
          ) : (
            <div className="w-full h-full grid place-items-center text-center p-6 bg-gradient-to-br from-xgreen to-forest">
              <div>
                <div className="text-6xl">🎄🎁🎅</div>
                <p className="mt-3 text-snow/60 text-sm">Group photo placeholder: the organiser can upload it in the admin dashboard.</p>
              </div>
            </div>
          )}
        </motion.div>

        <motion.section initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25 }} className="mt-8 space-y-5">
          <h2 className="font-display text-2xl text-center text-xgold">Choose who you are.</h2>

          {!started ? (
            <p className="text-center text-snow/80 rounded-xl border border-xgold/40 bg-forest/60 p-4">
              The organiser is still setting things up. Check back soon! 🎅
            </p>
          ) : (
            <>
              <ParticipantSelect
                participants={data.participants}
                value={selectedId}
                onChange={(id) => {
                  setSelectedId(id);
                  setCode('');
                  setError('');
                }}
              />

              <AnimatePresence>
                {selected && (
                  <motion.div
                    key={selected.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    className="flex flex-col items-center text-center gap-3 rounded-2xl border border-xgold/40 bg-forest/60 p-5"
                  >
                    <Avatar name={selected.name} src={selected.photo_url} size={96} className="!border-4" />
                    <p className="font-display text-2xl font-bold">{selected.name}</p>
                    <p className="text-snow/85">Ready to discover who you&apos;re buying a gift for?</p>
                    {needsCode && (
                      <input
                        className="input text-center tracking-[0.3em] uppercase max-w-[220px]"
                        placeholder="Access code"
                        value={code}
                        maxLength={12}
                        autoCapitalize="characters"
                        onChange={(e) => setCode(e.target.value)}
                      />
                    )}
                    <button
                      onClick={onContinue}
                      disabled={busy || (needsCode && !code.trim())}
                      className="btn-gold px-10 py-3.5 text-lg mt-1"
                    >
                      {busy ? 'One moment…' : 'Continue'}
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
              {error && <p className="text-center text-red-300 text-sm">{error}</p>}
              <p className="text-center text-snow/55 text-xs">
                {data.completed} of {data.total} friends have found their recipient.
              </p>
            </>
          )}
        </motion.section>
      </div>
    </main>
  );
}

function Centered({ children }: { children: React.ReactNode }) {
  return (
    <main className="min-h-screen grid place-items-center px-6 text-center text-snow/80">
      <Snow count={18} />
      <p className="max-w-sm">{children}</p>
    </main>
  );
}
