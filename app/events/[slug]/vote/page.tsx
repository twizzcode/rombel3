import Link from 'next/link';
import { CalendarDays, Check, ChevronRight, Circle, Vote } from 'lucide-react';
import { isOpen } from '@/lib/voting';
import { Countdown } from '@/components/countdown';
import { EventDescription } from '@/components/event-description';
import { ActionLink, BackLink, EventDates, eventStatus, Media, Notice, Status } from '@/components/votify';
import { VoteProgress } from '@/components/vote-progress';
import { ballotContext, categoryPath, type EventParams } from '../event';

export default async function EventPage({ params }: EventParams) {
  const { event, base, ballot } = await ballotContext((await params).slug);
  const active = isOpen(event);
  const status = eventStatus(event, active);
  const submitted = ballot?.status === 'SUBMITTED';
  const answers = new Map(ballot?.answers.map(answer => [answer.categoryId, answer]));
  const first = event.categories.find(category => category.isRequired && !answers.has(category.id)) ?? event.categories.find(category => !answers.has(category.id));
  const deadline = active ? event.endsAt : status === 'SCHEDULED' ? event.startsAt : null;

  return <div className="mx-auto max-w-4xl"><BackLink href="/dashboard">Dashboard</BackLink>
    <section className="panel relative isolate overflow-hidden p-6 sm:p-9"><div className="v-grid pointer-events-none absolute inset-0 -z-20" aria-hidden /><Media src={event.bannerUrl} className="absolute inset-0 -z-20 size-full object-cover" /><div className="absolute inset-0 -z-10 bg-[linear-gradient(100deg,#14131efc,#211533c4)]" aria-hidden />
      <div className="mb-6 flex flex-wrap items-center gap-2"><Status status={status} />{submitted && <span className="inline-flex items-center gap-1 rounded-full border border-border bg-card px-3 py-1 text-xs font-bold"><Check size={14} aria-hidden /> Suara terkirim</span>}</div><p className="eyebrow mb-2">Event rombel</p><h1 className="v-title break-words">{event.title}</h1><EventDescription text={event.description} /><div className="mt-5 grid gap-3"><EventDates {...event} />{deadline && <Countdown deadline={deadline.toISOString()} label={active ? 'Voting tutup dalam' : 'Voting buka dalam'} />}</div>
    </section>
    <section className="mt-8" aria-labelledby="categories-title"><div className="mb-4 flex items-center gap-3"><span className="grid size-10 place-items-center rounded-xl bg-primary/10 text-accent"><Vote size={20} aria-hidden /></span><div><p className="eyebrow">Daftar pilihan</p><h2 id="categories-title" className="text-2xl font-bold tracking-tight">Kategori voting</h2></div></div>
      {event.categories.length === 0 ? <Notice title="Belum ada kategori">Panitia belum menambahkan kategori voting.</Notice> : <><div className="panel mb-3 p-4"><VoteProgress completed={answers.size} total={event.categories.length} /></div><ul className="grid gap-2">{event.categories.map((category, index) => {
        const answer = answers.get(category.id);
        const content = <><span className="grid size-9 shrink-0 place-items-center overflow-hidden rounded-lg bg-muted text-accent">{answer ? <Check size={18} aria-hidden /> : <span className="font-mono text-xs" aria-hidden>{category.icon || String(index + 1).padStart(2, '0')}</span>}</span><div className="min-w-0 flex-1"><p className="break-words font-bold">{category.name}</p>{category.description && <p className="mt-1 whitespace-pre-line break-words text-sm text-muted-foreground">{category.description}</p>}<p className="mt-2 text-xs text-muted-foreground"><span className={answer ? 'font-semibold text-secondary' : 'font-semibold text-foreground'}>{answer?.isAbstained ? 'Abstain' : answer ? 'Sudah memilih' : 'Belum memilih'}</span> · {category.isRequired ? 'Wajib' : 'Opsional'}</p></div>{active && !submitted ? <ChevronRight size={18} className="shrink-0 text-muted-foreground" aria-hidden /> : <Circle size={10} className="shrink-0 text-muted-foreground" aria-hidden />}</>;
        return <li className="panel" key={category.id}>{active && !submitted ? <Link className="flex items-center gap-3 rounded-3xl p-3 hover:bg-muted/70" href={categoryPath(base, category.slug)}>{content}</Link> : <div className="flex items-center gap-3 p-3">{content}</div>}</li>;
      })}</ul></>}
    </section>
    <div className="sticky-actions flex-wrap">{submitted ? <><ActionLink href={`${base}/success`}>Lihat bukti suara</ActionLink><Link className="v-btn v-outline" href={`${base}/results`}>{active ? 'Lihat live count' : 'Lihat rekap suara'}</Link></> : status === 'PUBLISHED' ? <ActionLink href={`${base}/results`}>Lihat hasil</ActionLink> : active && event.categories.length > 0 ? <><ActionLink href={first ? categoryPath(base, first.slug) : `${base}/review`}>{ballot ? 'Lanjutkan voting' : 'Mulai voting'}</ActionLink>{ballot && <Link className="v-btn v-outline" href={`${base}/review`}>Tinjau pilihan</Link>}</> : <p className="flex items-center gap-2 text-sm text-muted-foreground"><CalendarDays size={16} aria-hidden /> Voting belum tersedia.</p>}</div>
  </div>;
}
