'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, Search, UsersRound } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { message, send } from './api';
import { Button } from './ui/button';
import { Input } from './ui/input';

type Candidate = { id: string; displayName: string };
type Props = {
  candidates: Candidate[]; initial: string[]; initialAbstained: boolean; allowAbstain: boolean;
  min: number; max: number; single: boolean; required: boolean; endpoint: string; next: string;
};

export function CandidateForm({ candidates, initial, initialAbstained, allowAbstain, min, max, single, required, endpoint, next }: Props) {
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState(initial);
  const [abstained, setAbstained] = useState(initialAbstained);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const router = useRouter();
  const filtered = candidates.filter(candidate => candidate.displayName.toLocaleLowerCase('id').includes(query.trim().toLocaleLowerCase('id')));
  const valid = abstained || selected.length >= min && selected.length <= max;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!valid || pending) return;
    setPending(true);
    setError('');
    try {
      await send(endpoint, { candidateIds: abstained ? [] : selected, isAbstained: abstained }, 'PUT');
      toast.success('Pilihan disimpan sebagai draf.');
      router.push(next);
      router.refresh();
    } catch (cause) {
      setError(message(cause));
      setPending(false);
    }
  }

  return <form onSubmit={submit} className="mt-6">
    {candidates.length > 0 && <label className="relative block"><span className="sr-only">Cari kandidat</span><Search className="pointer-events-none absolute left-3 top-3.5 text-muted-foreground" size={18} aria-hidden /><Input className="pl-10" placeholder="Cari nama kandidat…" type="search" value={query} onChange={event => setQuery(event.target.value)} /></label>}
    <fieldset disabled={pending} className="mt-4 min-w-0"><legend className="sr-only">Pilih kandidat</legend>
      {!filtered.length && <p className="panel flex items-center gap-3 p-5 text-sm text-muted-foreground" role="status"><UsersRound size={20} aria-hidden />{candidates.length ? 'Tidak ada kandidat yang cocok dengan pencarian.' : 'Belum ada kandidat yang dapat dipilih di kategori ini.'}</p>}
      <div className="grid gap-2 sm:grid-cols-2">{filtered.map(candidate => {
        const checked = selected.includes(candidate.id);
        return <label key={candidate.id} className={`panel flex min-h-16 min-w-0 items-center gap-3 p-3 has-focus-visible:outline-2 has-focus-visible:outline-primary ${checked ? 'border-primary bg-primary/10' : 'hover:border-primary/55'}`}>
          <span className="relative grid size-10 shrink-0 place-items-center overflow-hidden rounded-xl bg-muted font-mono text-xs font-semibold text-accent" aria-hidden>{candidate.displayName.trim().split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase()}</span>
          <span className="min-w-0 flex-1 break-words text-sm font-semibold">{candidate.displayName}</span><input type={single ? 'radio' : 'checkbox'} className="size-5 shrink-0 accent-primary" name={single ? 'candidate' : 'candidates'} value={candidate.id} checked={checked} disabled={!single && !checked && selected.length >= max} onChange={() => { setError(''); setAbstained(false); setSelected(single ? [candidate.id] : checked ? selected.filter(id => id !== candidate.id) : [...selected, candidate.id]); }} />
        </label>;
      })}</div>
      {allowAbstain && <label className={`panel mt-4 flex min-h-12 items-center gap-3 px-4 text-sm font-semibold ${abstained ? 'border-primary bg-primary/10' : ''}`}><input type={single ? 'radio' : 'checkbox'} name={single ? 'candidate' : 'abstain'} className="size-5 accent-primary" checked={abstained} onChange={event => { setError(''); setAbstained(event.target.checked); setSelected([]); }} /> Abstain (tidak memilih)</label>}
    </fieldset>
    {error && <p role="alert" className="mt-4 rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}
    <div className="sticky-actions flex-wrap"><p className="text-sm font-semibold text-muted-foreground" aria-live="polite">{abstained ? 'Abstain dipilih' : `${selected.length} dari maksimal ${max} dipilih`}</p><div className="flex flex-wrap gap-2">{!required && !pending && !initial.length && !initialAbstained && <Link href={next} className="v-btn v-outline">Lewati</Link>}<Button type="submit" disabled={!valid || pending}>{pending ? 'Menyimpan…' : 'Simpan & lanjut'}<ArrowRight size={16} aria-hidden /></Button></div></div>
  </form>;
}
