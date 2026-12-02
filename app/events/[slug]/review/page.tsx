import Link from 'next/link';
import { Check, Circle, Pencil, ShieldAlert } from 'lucide-react';
import { Countdown } from '@/components/countdown';
import { SubmitBallot } from '@/components/submit-ballot';
import { BackLink, Notice } from '@/components/votify';
import { VoteProgress } from '@/components/vote-progress';
import { categoryPath, openBallotContext, type EventParams } from '../event';

export default async function ReviewPage({ params }: EventParams) {
  const { event, base, ballot } = await openBallotContext((await params).slug);
  const answers = new Map(ballot?.answers.map(answer => [answer.categoryId, answer]));
  const missing = event.categories.filter(category => category.isRequired && !answers.has(category.id));
  return <div className="mx-auto max-w-3xl"><BackLink href={`${base}/vote`}>Daftar kategori</BackLink><section className="panel p-5 sm:p-7"><p className="eyebrow mb-3">{event.title} / Tinjauan akhir</p><h1 className="v-title">Tinjau pilihanmu</h1><p className="mt-3 text-sm leading-relaxed text-muted-foreground">Periksa pilihan di setiap kategori. Draf belum dihitung sebagai suara.</p><div className="mt-5 grid gap-4"><VoteProgress completed={answers.size} total={event.categories.length} />{event.endsAt && <Countdown deadline={event.endsAt.toISOString()} label="Voting tutup dalam" />}</div></section>
    {!event.categories.length ? <div className="mt-6"><Notice title="Belum ada kategori">Tidak ada pilihan untuk ditinjau.</Notice></div> : <ul className="mt-6 grid gap-3">{event.categories.map(category => {
      const answer = answers.get(category.id);
      const content = answer?.isAbstained ? 'Abstain' : answer?.selections.map(item => item.eligibility.candidate.displayName).sort((a, b) => a.localeCompare(b, 'id')).join(', ') || (category.isRequired ? 'Belum dijawab (wajib)' : 'Dilewati (opsional)');
      return <li key={category.id} className="panel flex items-start gap-3 p-4"><span className="grid size-9 shrink-0 place-items-center rounded-xl bg-muted text-accent">{answer ? <Check size={18} aria-hidden /> : <Circle size={15} aria-hidden />}</span><div className="min-w-0 flex-1"><h2 className="break-words font-bold">{category.name}</h2><p className="mt-1 break-words text-sm text-muted-foreground">{content}</p></div><Link className="v-btn v-outline shrink-0" aria-label={`Ubah pilihan ${category.name}`} href={`${categoryPath(base, category.slug)}?from=review`}><Pencil size={14} aria-hidden /><span className="hidden sm:inline">Ubah</span></Link></li>;
    })}</ul>}
    {missing.length > 0 && <p className="mt-5 flex items-start gap-2 rounded-xl border border-amber-200/25 bg-amber-200/10 p-3 text-sm text-amber-100"><ShieldAlert size={18} className="shrink-0" aria-hidden /> Lengkapi {missing.length} kategori wajib sebelum mengirim suara.</p>}
    <div className="sticky-actions flex-wrap"><Link className="v-btn v-outline" href={missing[0] ? categoryPath(base, missing[0].slug) : `${base}/vote`}>{missing.length ? 'Lengkapi pilihan' : 'Daftar kategori'}</Link><SubmitBallot endpoint={`/api/events/${event.id}/ballot/submit`} successHref={`${base}/success`} reviewedAt={ballot?.updatedAt.toISOString() ?? ''} disabled={missing.length > 0 || event.categories.length === 0} /></div>
  </div>;
}
