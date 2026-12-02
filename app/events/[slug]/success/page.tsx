import Link from 'next/link';
import { redirect } from 'next/navigation';
import { LockKeyhole } from 'lucide-react';
import { SuccessMark } from '@/components/success-mark';
import { ActionLink, formatDate } from '@/components/votify';
import { isOpen } from '@/lib/voting';
import { ballotContext, type EventParams } from '../event';

export default async function SuccessPage({ params }: EventParams) {
  const { event, base, ballot } = await ballotContext((await params).slug);
  if (ballot?.status !== 'SUBMITTED' || !ballot.submittedAt) redirect(`${base}/vote`);
  return <section className="panel relative isolate mx-auto max-w-2xl overflow-hidden p-6 text-center sm:p-12"><div className="v-grid pointer-events-none absolute inset-0 -z-10 [mask-image:radial-gradient(ellipse_at_top,black,transparent_75%)]" aria-hidden /><SuccessMark /><p className="eyebrow mb-3">Konfirmasi suara</p><h1 className="v-title">Voting kamu berhasil dikirim!</h1><p className="mx-auto mt-4 max-w-md text-sm leading-relaxed text-muted-foreground">Terima kasih sudah berpartisipasi dalam <strong className="text-foreground">{event.title}</strong>.</p>
    <dl className="mt-7 grid gap-4 rounded-2xl border border-border bg-background p-4 text-left text-sm"><div><dt className="text-xs text-muted-foreground">ID suara</dt><dd className="mt-1 break-all font-mono">{ballot.id}</dd></div><div><dt className="text-xs text-muted-foreground">Waktu pengiriman</dt><dd className="mt-1"><time dateTime={ballot.submittedAt.toISOString()}>{formatDate(ballot.submittedAt, event.timezone)} ({event.timezone})</time></dd></div></dl>
    <section className="mt-6 text-left" aria-labelledby="receipt-choices"><h2 id="receipt-choices" className="text-lg font-bold">Pilihanmu per kategori</h2><dl className="mt-2 divide-y divide-border">{event.categories.map(category => {
      const answer = ballot.answers.find(item => item.categoryId === category.id);
      return <div key={category.id} className="py-3"><dt className="font-semibold">{category.name}</dt><dd className="mt-1 text-sm text-muted-foreground">{answer?.isAbstained ? 'Abstain' : answer?.selections.map(item => item.eligibility.candidate.displayName).sort((a, b) => a.localeCompare(b, 'id')).join(category.selectionType === 'PAIR' ? ' & ' : ', ') || 'Dilewati'}</dd></div>;
    })}</dl></section>
    <p className="mt-4 flex items-center justify-center gap-2 text-xs text-muted-foreground"><LockKeyhole size={14} aria-hidden /> Suara final</p><div className="mt-6 flex flex-wrap justify-center gap-2"><ActionLink href={`${base}/results`}>{isOpen(event) ? 'Lihat live count' : 'Lihat rekap suara'}</ActionLink><Link href="/dashboard" className="v-btn v-outline">Kembali ke dashboard</Link></div>
  </section>;
}
