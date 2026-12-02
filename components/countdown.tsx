'use client';

import { Clock3 } from 'lucide-react';
import { useEffect, useState } from 'react';

export function Countdown({ deadline, label }: { deadline: string; label: string }) {
  const [remaining, setRemaining] = useState<number | null>(null);
  useEffect(() => {
    const update = () => setRemaining(Math.max(0, Math.ceil((Date.parse(deadline) - Date.now()) / 1000)));
    update();
    const interval = window.setInterval(update, 1000);
    return () => window.clearInterval(interval);
  }, [deadline]);
  const time = remaining === null ? '—' : remaining === 0 ? 'Waktu habis' : `${Math.floor(remaining / 86400) ? `${Math.floor(remaining / 86400)}h ` : ''}${[Math.floor(remaining / 3600) % 24, Math.floor(remaining / 60) % 60, remaining % 60].map(value => String(value).padStart(2, '0')).join(':')}`;
  return <p className="inline-flex w-fit items-center gap-2 rounded-lg border border-primary/20 bg-primary/10 px-3 py-2 text-xs font-semibold text-accent"><Clock3 size={15} aria-hidden />{label}: <span role="timer" className="font-mono tabular-nums">{time}</span></p>;
}
