import Link from 'next/link';
import { redirect } from 'next/navigation';
import { LockKeyhole } from 'lucide-react';
import { SuccessMark } from '@/components/success-mark';
import { ActionLink, formatDate } from '@/components/votify';
import { ballotContext, type EventParams } from '../event';

export default async function SuccessPage({ params }: EventParams) {
  const { event, base, ballot } = await ballotContext((await params).slug);
  if (ballot?.status !== 'SUBMITTED' || !ballot.submittedAt) redirect(`${base}/vote`);
  return <section className="panel relative isolate mx-auto max-w-2xl overflow-hidden p-6 text-center sm:p-12"><div className="v-grid pointer-events-none absolute inset-0 -z-10 [mask-image:radial-gradient(ellipse_at_top,black,transparent_75%)]" aria-hidden /><SuccessMark /><p className="eyebrow mb-3">Konfirmasi suara</p><h1 className="v-title">Voting kamu berhasil dikirim!</h1><p className="mx-auto mt-4 max-w-md text-sm leading-relaxed text-muted-foreground">Terima kasih sudah berpartisipasi. {event.status !== 'PUBLISHED' && <>Tunggu hasil pemilihan <strong className="text-foreground">{event.title}</strong>.</>}</p>
    <dl className="mt-7 grid gap-4 rounded-2xl border border-border bg-background p-4 text-left text-sm"><div><dt className="text-xs text-muted-foreground">ID suara</dt><dd className="mt-1 break-all font-mono">{ballot.id}</dd></div><div><dt className="text-xs text-muted-foreground">Waktu pengiriman</dt><dd className="mt-1"><time dateTime={ballot.submittedAt.toISOString()}>{formatDate(ballot.submittedAt, event.timezone)} ({event.timezone})</time></dd></div></dl>
    <p className="mt-4 flex items-center justify-center gap-2 text-xs text-muted-foreground"><LockKeyhole size={14} aria-hidden /> Suara final</p><div className="mt-6 flex flex-wrap justify-center gap-2">{event.status === 'PUBLISHED' && <ActionLink href={`${base}/results`}>Lihat hasil</ActionLink>}<Link href="/dashboard" className="v-btn v-outline">Kembali ke dashboard</Link></div>
  </section>;
}
