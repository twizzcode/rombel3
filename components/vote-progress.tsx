import { Layers3 } from 'lucide-react';

export function VoteProgress({ completed, total }: { completed: number; total: number }) {
  return <div className="grid gap-2"><p className="flex items-center justify-between gap-2 text-xs font-semibold text-muted-foreground"><span className="flex items-center gap-2"><Layers3 size={15} aria-hidden /> Kategori terjawab</span><span className="text-foreground">{completed} / {total}</span></p>{total > 0 && <progress className="progress-track" max={total} value={completed} aria-label="Kategori terjawab" />}</div>;
}
