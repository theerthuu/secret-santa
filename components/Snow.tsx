'use client';
import { useEffect, useState } from 'react';

type Flake = { left: number; size: number; dur: number; delay: number; drift: number; ch: string };

/** Gentle snowfall. Generated on the client only (avoids hydration mismatch). */
export default function Snow({ count = 28 }: { count?: number }) {
  const [flakes, setFlakes] = useState<Flake[]>([]);
  useEffect(() => {
    setFlakes(
      Array.from({ length: count }, () => ({
        left: Math.random() * 100,
        size: 10 + Math.random() * 14,
        dur: 9 + Math.random() * 10,
        delay: -Math.random() * 15,
        drift: (Math.random() - 0.5) * 120,
        ch: Math.random() > 0.5 ? '❄' : '•',
      }))
    );
  }, [count]);
  return (
    <div aria-hidden>
      {flakes.map((f, i) => (
        <span
          key={i}
          className="snowflake"
          style={{
            left: `${f.left}%`,
            fontSize: f.size,
            animationDuration: `${f.dur}s`,
            animationDelay: `${f.delay}s`,
            ['--drift' as string]: `${f.drift}px`,
          }}
        >
          {f.ch}
        </span>
      ))}
    </div>
  );
}
