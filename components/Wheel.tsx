'use client';
import { useEffect, useId, useRef, useState } from 'react';
import { chime, isMuted, setMuted, tick, unlockAudio, whoosh } from '@/lib/sound';
import type { Person } from '@/lib/types';

const C = 200; // viewBox centre
const R = 186; // segment radius
const PHOTO_R_POS = 142; // distance of photo centre from wheel centre
const GOLD = '#D9AE55';

const pt = (angleDeg: number, r: number): [number, number] => {
  const t = (angleDeg * Math.PI) / 180;
  return [C + r * Math.sin(t), C - r * Math.cos(t)];
};

function segmentColor(i: number, n: number) {
  if (n % 2 === 1 && i === n - 1) return '#8f6f26'; // keep neighbours different on odd counts
  return i % 2 === 0 ? '#B72435' : '#1a5a3f';
}

const SPIN_MS = 6500;

/**
 * Photo-and-name spinning wheel (SVG).
 * - `people` is every participant except the one spinning, in a fixed order, all styled identically.
 * - `spin()` asks the server for the predetermined recipient id; the wheel then rotates to land on it.
 * Angles are measured clockwise from the top; the pointer sits at the top.
 */
export default function Wheel({
  people,
  spin,
  onDone,
  buttonLabel = 'Spin the Wheel',
}: {
  people: Person[];
  spin: () => Promise<string>;
  onDone: (recipientId: string) => void;
  buttonLabel?: string;
}) {
  const uid = useId().replace(/:/g, '');
  const n = people.length;
  const seg = 360 / n;
  const [rotation, setRotation] = useState(0);
  const [phase, setPhase] = useState<'idle' | 'waiting' | 'spinning' | 'done'>('idle');
  const [hit, setHit] = useState<number | null>(null);
  const [error, setError] = useState('');
  const [mute, setMute] = useState(false);
  const wheelRef = useRef<HTMLDivElement>(null);
  const pointerRef = useRef<SVGSVGElement>(null);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    setMute(isMuted());
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  /** Reads the wheel's real on-screen angle every frame and ticks each time a segment boundary crosses the pointer. */
  function startTicks() {
    const el = wheelRef.current;
    if (!el) return;
    let prev = 0;
    let travelled = 0;
    let seen = 0;
    let lastTick = 0;
    const loop = (t: number) => {
      const m = getComputedStyle(el).transform;
      if (m && m !== 'none') {
        const v = m.match(/matrix\(([^)]+)\)/);
        if (v) {
          const [a, b] = v[1].split(',').map(Number);
          const angle = (Math.atan2(b, a) * 180) / Math.PI;
          let d = angle - prev;
          if (d < -180) d += 360;
          if (d > 180) d -= 360;
          if (d > 0) travelled += d;
          prev = angle;
          const k = Math.floor(travelled / seg);
          if (k > seen) {
            seen = k;
            if (t - lastTick > 26) {
              lastTick = t;
              tick();
              const ptr = pointerRef.current;
              if (ptr) {
                ptr.style.transform = 'translateX(-50%) rotate(-16deg)';
                window.setTimeout(() => {
                  if (ptr) ptr.style.transform = 'translateX(-50%) rotate(0deg)';
                }, 70);
              }
            }
          }
        }
      }
      rafRef.current = requestAnimationFrame(loop);
    };
    rafRef.current = requestAnimationFrame(loop);
  }

  async function go() {
    if (phase !== 'idle') return; // blocks repeated clicks during and after the spin
    unlockAudio(); // must happen inside the tap handler for browsers to allow sound
    setPhase('waiting');
    setError('');
    try {
      const id = await spin();
      const index = people.findIndex((p) => p.id === id);
      if (index < 0) throw new Error('Something went wrong. Please refresh and try again.');

      // Rotation R puts wheel-angle (360 - R mod 360) under the pointer. Aim at the segment centre,
      // with a little jitter inside the segment so it looks natural but never crosses a boundary.
      const jitter = (Math.random() - 0.5) * seg * 0.5;
      const target = (index + 0.5) * seg + jitter;
      const base = Math.ceil(rotation / 360) * 360;
      const finalRotation = base + 360 * (6 + Math.floor(Math.random() * 3)) + (360 - target);

      setPhase('spinning');
      // next frame so the transition runs from the current angle
      requestAnimationFrame(() => setRotation(finalRotation));
      whoosh();
      startTicks();
      window.setTimeout(() => {
        if (rafRef.current) cancelAnimationFrame(rafRef.current);
        chime();
        setHit(index);
        setPhase('done');
        window.setTimeout(() => onDone(id), 1500);
      }, SPIN_MS + 200);
    } catch (e) {
      setError((e as Error).message);
      setPhase('idle');
    }
  }

  const photoR = Math.max(12, Math.min(30, Math.sin((seg / 2) * (Math.PI / 180)) * PHOTO_R_POS * 0.82));
  const fontSize = Math.max(8, Math.min(15, (seg / 360) * 2 * Math.PI * 82 * 0.5));
  const maxChars = Math.max(4, Math.floor(78 / (fontSize * 0.58)));

  return (
    <div className="flex flex-col items-center gap-6 w-full">
      <div className="relative" style={{ width: 'min(92vw, 440px)', aspectRatio: '1' }}>
        {/* fixed pointer */}
        <svg
          ref={pointerRef}
          viewBox="0 0 40 50"
          className="absolute left-1/2 -top-3 w-9 z-10 drop-shadow-lg"
          style={{ transform: 'translateX(-50%)', transformOrigin: '50% 22%', transition: 'transform 70ms ease-out' }}
          aria-hidden
        >
          <path d="M20 48 L3 6 Q20 -4 37 6 Z" fill={GOLD} stroke="#7a5a1a" strokeWidth="2" />
          <circle cx="20" cy="14" r="4" fill="#B72435" />
        </svg>

        <div
          ref={wheelRef}
          className="wheel-spin w-full h-full"
          style={{
            transform: `rotate(${rotation}deg)`,
            transition: phase === 'spinning' ? `transform ${SPIN_MS}ms cubic-bezier(0.22, 0.6, 0.12, 1)` : 'none',
          }}
        >
          <svg viewBox="0 0 400 400" className="w-full h-full" role="img" aria-label="Secret Santa wheel">
            <defs>
              {people.map((p, i) => (
                <clipPath key={p.id} id={`${uid}-clip-${i}`}>
                  <circle cx={C} cy={C - PHOTO_R_POS} r={photoR} />
                </clipPath>
              ))}
              <filter id={`${uid}-glow`} x="-20%" y="-20%" width="140%" height="140%">
                <feGaussianBlur stdDeviation="3" result="b" />
                <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
              </filter>
            </defs>

            {/* golden outer border */}
            <circle cx={C} cy={C} r={R + 10} fill="#0B241A" stroke={GOLD} strokeWidth="8" />
            {Array.from({ length: 24 }, (_, i) => {
              const [x, y] = pt((360 / 24) * i, R + 10);
              return <circle key={i} cx={x} cy={y} r="2.6" fill={i % 2 ? '#FAF9F6' : '#E6C06F'} />;
            })}

            {people.map((p, i) => {
              const a1 = i * seg;
              const a2 = (i + 1) * seg;
              const mid = a1 + seg / 2;
              const [x1, y1] = pt(a1, R);
              const [x2, y2] = pt(a2, R);
              const large = seg > 180 ? 1 : 0;
              const d = n === 1 ? '' : `M${C},${C} L${x1},${y1} A${R},${R} 0 ${large} 1 ${x2},${y2} Z`;
              const label = p.name.length > maxChars ? p.name.slice(0, maxChars - 1) + '…' : p.name;
              return (
                <g key={p.id}>
                  <path d={d} fill={segmentColor(i, n)} stroke={GOLD} strokeWidth="1.5" />
                  <g transform={`rotate(${mid} ${C} ${C})`}>
                    {/* name, running along the radius from centre outwards */}
                    <text
                      transform={`translate(${C + fontSize * 0.35} ${C - 78}) rotate(-90)`}
                      textAnchor="middle"
                      fontSize={fontSize}
                      fontWeight="700"
                      fill="#FAF9F6"
                      style={{ fontFamily: 'Inter, sans-serif' }}
                    >
                      {label}
                    </text>
                    {/* circular photo frame */}
                    <circle cx={C} cy={C - PHOTO_R_POS} r={photoR + 2.5} fill={GOLD} />
                    {p.photo_url ? (
                      <image
                        href={p.photo_url}
                        x={C - photoR}
                        y={C - PHOTO_R_POS - photoR}
                        width={photoR * 2}
                        height={photoR * 2}
                        preserveAspectRatio="xMidYMin slice"
                        clipPath={`url(#${uid}-clip-${i})`}
                      />
                    ) : (
                      <>
                        <circle cx={C} cy={C - PHOTO_R_POS} r={photoR} fill="#0B241A" />
                        <text
                          x={C}
                          y={C - PHOTO_R_POS + photoR * 0.35}
                          textAnchor="middle"
                          fontSize={photoR * 1.0}
                          fontWeight="700"
                          fill={GOLD}
                          style={{ fontFamily: '"Playfair Display", serif' }}
                        >
                          {p.name.charAt(0).toUpperCase()}
                        </text>
                      </>
                    )}
                  </g>
                  {hit === i && <path d={d} fill="#FFFFFF" opacity="0.38" filter={`url(#${uid}-glow)`} className="animate-pulse" />}
                </g>
              );
            })}

            {/* hub */}
            <circle cx={C} cy={C} r="26" fill={GOLD} stroke="#7a5a1a" strokeWidth="3" />
            <text x={C} y={C + 9} textAnchor="middle" fontSize="26" fill="#B72435">★</text>
          </svg>
        </div>
      </div>

      <button
        onClick={go}
        disabled={phase !== 'idle'}
        className="btn-gold px-10 py-4 text-lg min-w-[240px]"
      >
        {phase === 'idle' ? `🎁 ${buttonLabel}` : phase === 'done' ? 'Found you someone! 🎄' : 'Spinning…'}
      </button>
      <button
        type="button"
        onClick={() => {
          setMuted(!mute);
          setMute(!mute);
        }}
        className="rounded-full border border-xgold/50 px-4 py-1.5 text-sm text-snow/80 hover:bg-xgold/10"
      >
        {mute ? '🔇 Sound off' : '🔊 Sound on'}
      </button>
      {error && <p className="text-red-300 text-sm text-center max-w-xs">{error}</p>}
    </div>
  );
}
