'use client';
import { useEffect } from 'react';
import { motion } from 'framer-motion';
import confetti from 'canvas-confetti';
import Snow from './Snow';
import Lights from './Lights';

export default function Completion({ groupPhoto, eventName }: { groupPhoto: string | null; eventName: string }) {
  useEffect(() => {
    const end = Date.now() + 2500;
    const colors = ['#B72435', '#D9AE55', '#FAF9F6', '#2c7a5b'];
    (function frame() {
      confetti({ particleCount: 4, angle: 60, spread: 60, origin: { x: 0 }, colors });
      confetti({ particleCount: 4, angle: 120, spread: 60, origin: { x: 1 }, colors });
      if (Date.now() < end) requestAnimationFrame(frame);
    })();
  }, []);

  return (
    <main className="relative min-h-screen overflow-hidden flex flex-col items-center justify-center px-5 py-10 text-center">
      <Snow count={36} />
      <Lights className="absolute top-0 left-0 right-0 px-2" count={16} />
      <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="w-full max-w-2xl">
        <div className="gold-frame rounded-2xl overflow-hidden aspect-[16/10] bg-xgreen">
          {groupPhoto ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={groupPhoto} alt="The whole group" className="w-full h-full object-cover" />
          ) : (
            <div className="w-full h-full grid place-items-center text-7xl">🎄</div>
          )}
        </div>
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-xgold mt-8">Everyone has found their Secret Santa recipient!</h1>
        <p className="text-xl mt-3">Let the gifting begin! 🎁</p>
        <p className="font-display text-4xl sm:text-5xl font-extrabold mt-6 text-snow" style={{ textShadow: '0 0 24px rgba(183,36,53,0.7)' }}>
          Merry Christmas!
        </p>
        <p className="text-snow/50 text-sm mt-6">{eventName}</p>
      </motion.div>
    </main>
  );
}
