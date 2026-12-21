'use client';
import { useEffect, useRef, useState } from 'react';
import Avatar from './Avatar';
import type { PublicParticipant } from '@/lib/types';

/** Custom dropdown (a native <select> can't show photographs). */
export default function ParticipantSelect({
  participants,
  value,
  onChange,
}: {
  participants: PublicParticipant[];
  value: string | null;
  onChange: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const selected = participants.find((p) => p.id === value) ?? null;

  useEffect(() => {
    const close = (e: MouseEvent | TouchEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    document.addEventListener('touchstart', close);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('touchstart', close);
    };
  }, []);

  return (
    <div ref={ref} className="relative w-full">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className="input flex items-center justify-between gap-3 text-left"
      >
        <span className="flex items-center gap-3 min-w-0">
          {selected ? (
            <>
              <Avatar name={selected.name} src={selected.photo_url} size={32} />
              <span className="truncate font-medium">{selected.name}</span>
            </>
          ) : (
            <span className="text-snow/60">Select your name…</span>
          )}
        </span>
        <span className={`text-xgold transition-transform ${open ? 'rotate-180' : ''}`}>▾</span>
      </button>

      {open && (
        <ul
          role="listbox"
          className="absolute z-30 mt-2 w-full max-h-72 overflow-y-auto rounded-xl border border-xgold/60 bg-forest/95 backdrop-blur shadow-2xl"
        >
          {participants.map((p) => (
            <li key={p.id}>
              <button
                type="button"
                role="option"
                aria-selected={p.id === value}
                disabled={p.draw_completed}
                onClick={() => {
                  onChange(p.id);
                  setOpen(false);
                }}
                className={`w-full flex items-center gap-3 px-3 py-2.5 text-left transition-colors ${
                  p.draw_completed ? 'opacity-45 cursor-not-allowed' : 'hover:bg-xgold/15'
                } ${p.id === value ? 'bg-xgold/20' : ''}`}
              >
                <Avatar name={p.name} src={p.photo_url} size={36} />
                <span className="flex-1 truncate">{p.name}</span>
                {p.draw_completed && <span className="text-xs text-xgold">✓ done</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
