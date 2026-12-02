import { BarChart3, Crown, UsersRound, Vote } from 'lucide-react';
import { AppError } from '@/lib/http';
import { getResults } from '@/lib/results';
import { isOpen } from '@/lib/voting';
import { ResultChart } from '@/components/result-chart';
import { LiveRefresh } from '@/components/live-refresh';
import { BackLink, Notice, Status } from '@/components/votify';
import { eventContext, type EventParams } from '../event';

const percent = new Intl.NumberFormat('id-ID', { style: 'percent', maximumFractionDigits: 1 });
const resultLabels = { WINNER: 'Pemenang', TIE: 'Seri', NO_VOTES: 'Belum ada suara' };

export default async function ResultsPage({ params }: EventParams) {
  const { event, base, user } = await eventContext((await params).slug);
  const results = await getResults(event.id, { role: 'VOTER', id: user.id }).catch((error: unknown) => {
    if (error instanceof AppError && error.status === 404) return null;
    throw error;
  });
  const live = isOpen(event);
  const stats = results ? [
    { label: 'Pemilih terdaftar', value: results.totalParticipants, icon: UsersRound },
    { label: 'Suara terkirim', value: results.totalBallots, icon: Vote },
    { label: 'Partisipasi', value: percent.format(results.participationRate / 100), icon: BarChart3 },
  ] : [];
  return <div className="mx-auto max-w-4xl"><BackLink href={`${base}/vote`}>Detail event</BackLink><section className="panel relative isolate overflow-hidden p-6 sm:p-9"><div className="v-grid pointer-events-none absolute inset-0 -z-10 [mask-image:linear-gradient(90deg,transparent,black)]" aria-hidden />{results && event.status === 'PUBLISHED' && <Status status="PUBLISHED" />}<p className="eyebrow mt-4">{event.title}</p><h1 className="v-title mt-2">Hasil voting</h1><p className="mt-4 text-sm leading-relaxed text-muted-foreground">{live || event.resultsVisibility === 'FULL' ? 'Lihat peringkat dan perolehan suara setiap kategori.' : 'Lihat peringkat teratas setiap kategori.'}</p></section>
    {!results ? <div className="mt-5"><Notice title="Hasil belum tersedia">Kirim suara final untuk melihat rekap, atau tunggu hasil dipublikasikan.</Notice></div> : <>{live && <div className="mt-4"><LiveRefresh /></div>}<dl className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">{stats.map(({ label, value, icon: Icon }) => <div key={label} className="panel flex items-center gap-3 p-4"><span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-accent"><Icon size={21} aria-hidden /></span><div><dt className="text-xs text-muted-foreground">{label}</dt><dd className="mt-0.5 text-xl font-black tabular-nums">{value}</dd></div></div>)}</dl>
      <section aria-labelledby="published-categories" className="mt-8"><h2 id="published-categories" className="mb-4 text-2xl font-black tracking-tight">Perolehan per kategori</h2>{results.categories.length === 0 ? <Notice title="Tidak ada kategori">Event ini tidak memiliki kategori yang bisa ditampilkan.</Notice> : <div className="grid gap-4">{results.categories.map(category => <section key={category.id} className="panel p-5 sm:p-6"><div className="flex flex-wrap items-start justify-between gap-2"><h3 className="min-w-0 break-words text-lg font-black">{category.icon && <span className="mr-2 text-accent" aria-hidden>{category.icon}</span>}{category.name}</h3><span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-bold text-accent">{category.status === 'WINNER' && <Crown size={14} aria-hidden />}{live && category.status === 'WINNER' ? 'Unggul sementara' : resultLabels[category.status]}</span></div><p className="mt-2 text-xs text-muted-foreground">{category.validAnswers} jawaban valid · {category.abstentions} abstain</p>
        <ResultChart rows={category.ranking} />
        {!category.ranking.length ? <p className="mt-4 text-sm text-muted-foreground">Belum ada suara valid di kategori ini.</p> : <ol className="mt-5 grid gap-4" aria-label={`Perolehan suara ${category.name}`}>{category.ranking.map((row, index) => <li key={index}><div className="mb-1.5 flex items-baseline justify-between gap-3 text-sm"><span className="min-w-0 break-words font-semibold"><span className="mr-2 font-mono text-xs text-accent">#{row.rank}</span>{row.names.join(' & ')}</span><span className="shrink-0 text-right text-xs tabular-nums text-muted-foreground">{row.votes} suara · {percent.format(row.percentage / 100)}</span></div><progress className="progress-track" value={row.percentage} max={100} aria-hidden /></li>)}</ol>}
      </section>)}</div>}</section></>}
  </div>;
}
