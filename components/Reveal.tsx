'use client';
import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import confetti from 'canvas-confetti';
import Avatar from './Avatar';
import { jingle } from '@/lib/sound';
import Snow from './Snow';
import Lights from './Lights';
import type { Person } from '@/lib/types';

export default function Reveal({
  recipient,
  onFinish,
  finishing,
}: {
  recipient: Person;
  onFinish: () => void;
  finishing: boolean;
}) {
  const [opened, setOpened] = useState(false);

  useEffect(() => {
    const t = window.setTimeout(() => {
      setOpened(true);
      jingle();
      const colors = ['#B72435', '#D9AE55', '#FAF9F6', '#2c7a5b'];
      confetti({ particleCount: 140, spread: 80, origin: { y: 0.55 }, colors });
      window.setTimeout(() => confetti({ particleCount: 90, angle: 60, spread: 70, origin: { x: 0, y: 0.7 }, colors }), 350);
      window.setTimeout(() => confetti({ particleCount: 90, angle: 120, spread: 70, origin: { x: 1, y: 0.7 }, colors }), 350);
    }, 1100);
    return () => window.clearTimeout(t);
  }, []);

  return (
    <main className="relative min-h-screen overflow-hidden flex flex-col items-center justify-center px-5 py-10 text-center">
      <Snow />
      <Lights className="absolute top-0 left-0 right-0 px-2" count={16} />

      <motion.h1
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="font-display text-4xl sm:text-5xl font-bold text-xgold"
      >
        Congratulations!
      </motion.h1>
      <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.4 }} className="mt-3 text-lg text-snow/90">
        Your Secret Santa gift recipient is…
      </motion.p>

      <div className="relative my-8 grid place-items-center" style={{ width: 'min(72vw, 300px)', height: 'min(72vw, 300px)' }}>
        {/* the gift box that opens */}
        <motion.div
          className={`absolute text-[110px] leading-none ${opened ? '' : 'shake'}`}
          animate={opened ? { scale: 0.2, opacity: 0, y: 40 } : { scale: 1, opacity: 1 }}
          transition={{ duration: 0.5 }}
          aria-hidden
        >
          🎁
        </motion.div>
        <motion.div
          initial={{ scale: 0.1, opacity: 0, y: 60 }}
          animate={opened ? { scale: 1, opacity: 1, y: 0 } : {}}
          transition={{ type: 'spring', stiffness: 120, damping: 12 }}
          className="rounded-full"
          style={{ boxShadow: '0 0 0 6px rgba(217,174,85,0.25), 0 0 60px rgba(217,174,85,0.45)' }}
        >
          <Avatar
            name={recipient.name}
            src={recipient.photo_url}
            size={typeof window !== 'undefined' ? Math.min(300, Math.round(window.innerWidth * 0.72)) : 280}
            className="!border-4"
          />
        </motion.div>
      </div>

      <motion.h2
        initial={{ opacity: 0, scale: 0.9 }}
        animate={opened ? { opacity: 1, scale: 1 } : {}}
        transition={{ delay: 0.3 }}
        className="font-display text-5xl sm:text-6xl font-extrabold text-snow"
        style={{ textShadow: '0 0 24px rgba(217,174,85,0.6)' }}
      >
        {recipient.name}
      </motion.h2>

      <motion.div initial={{ opacity: 0 }} animate={opened ? { opacity: 1 } : {}} transition={{ delay: 0.9 }} className="mt-6 space-y-2">
        <p className="text-lg text-snow/90">Now it&apos;s your turn to make their Christmas special!</p>
        <p className="text-sm font-semibold text-xgold">🤫 Remember, it&apos;s a secret. Don&apos;t tell anyone!</p>
      </motion.div>

      <motion.button
        initial={{ opacity: 0 }}
        animate={opened ? { opacity: 1 } : {}}
        transition={{ delay: 1.4 }}
        onClick={onFinish}
        disabled={!opened || finishing}
        className="btn-red mt-9 px-8 py-4 text-lg"
      >
        {finishing ? 'Hiding…' : 'Finish & Hide Result'}
      </motion.button>
    </main>
  );
}
