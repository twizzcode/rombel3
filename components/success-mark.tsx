'use client';

import { BadgeCheck } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';

export function SuccessMark() {
  const reduced = useReducedMotion();
  return <motion.span initial={reduced ? false : { scale: 0.85, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ duration: 0.25 }} className="hero-orbit mx-auto mb-6 grid size-20 place-items-center rounded-3xl border border-primary/40 bg-primary/10 text-accent" aria-hidden><BadgeCheck size={42} /></motion.span>;
}
