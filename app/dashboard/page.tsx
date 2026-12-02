import type { Metadata } from 'next';
import Link from 'next/link';
import { CalendarRange, ChevronRight, Layers3, Radio, UserRound } from 'lucide-react';
import { requirePage } from '@/lib/auth';
import { isOpen, listVoterEvents } from '@/lib/voting';
import { Logout } from '@/components/auth-form';
import { Countdown } from '@/components/countdown';
import { EventDates, eventStatus, Frame, Media, Notice, Status } from '@/components/votify';

export const metadata: Metadata = { title: 'Dashboard pemilih' };

export default async function DashboardPage() {
  const user = await requirePage('VOTER');
  const events = await listVoterEvents(user.id);
  return <Frame action={<Logout />}><div className="wrap space-y-9 py-8 sm:py-12">
    <section className="panel relative isolate overflow-hidden p-6 sm:p-9"><div className="v-grid pointer-events-none absolute inset-0 -z-10 [mask-image:linear-gradient(90deg,transparent,black)]" aria-hidden /><div className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_100%_10%,#392158,transparent_65%)]" aria-hidden />
      <p className="eyebrow mb-3 flex items-center gap-2"><Radio size={15} aria-hidden /> Dashboard pemilih</p><h1 className="v-title break-words">Halo, {user.name}!</h1><p className="mt-3 max-w-md text-sm leading-relaxed text-muted-foreground">Lihat agenda rombelmu dan berikan suara di event yang tersedia.</p>
      <div className="mt-6 flex flex-wrap items-center gap-2"><span className="inline-flex items-center gap-2 rounded-lg border border-border bg-background/75 px-3 py-2 text-xs font-semibold"><UserRound size={15} aria-hidden /> {user.nim ?? 'Pemilih'}</span>{user.memberships.map(({ group }) => <span key={group.id} className="rounded-lg border border-border bg-background/75 px-3 py-2 text-xs font-semibold">{group.name}</span>)}<Link className="rounded-lg px-3 py-2 text-xs font-semibold text-accent hover:underline" href="/change-password">Ubah kata sandi</Link></div>
    </section>
    <section aria-labelledby="event-list"><div className="mb-5 flex flex-wrap items-end justify-between gap-2"><div><p className="eyebrow mb-2">Agenda rombel</p><h2 id="event-list" className="text-2xl font-black tracking-tight sm:text-3xl">Event voting</h2></div><span className="rounded-full border border-border px-3 py-1 text-xs text-muted-foreground">{events.length} event</span></div>
      {events.length === 0 ? <Notice title="Belum ada event voting">Saat panitia menambahkanmu sebagai pemilih, event akan tampil di sini.</Notice> : <ul className="grid gap-4 md:grid-cols-2">{events.map(event => {
        const active = isOpen(event);
        const status = eventStatus(event, active);
        const deadline = active ? event.endsAt : status === 'SCHEDULED' ? event.startsAt : null;
        const ballot = event.ballots[0];
        const base = `/events/${encodeURIComponent(event.slug)}`;
        const href = ballot?.status === 'SUBMITTED' ? `${base}/success` : status === 'PUBLISHED' ? `${base}/results` : `${base}/vote`;
        return <li key={event.id} className="panel flex min-w-0 flex-col overflow-hidden"><div className="relative isolate flex min-h-28 items-start justify-between gap-2 overflow-hidden border-b border-border bg-[#1c1530] p-5"><div className="v-grid absolute inset-0 -z-20" aria-hidden /><Media src={event.bannerUrl} className="absolute inset-0 -z-10 size-full object-cover opacity-60" /><div className="absolute inset-0 -z-10 bg-linear-to-b from-black/35 to-transparent" aria-hidden /><Status status={status} /><span className="grid size-9 place-items-center rounded-lg border border-primary/30 bg-[#25193b] text-accent"><CalendarRange size={19} aria-hidden /></span></div>
          <div className="flex flex-1 flex-col items-start gap-3 p-5"><h3 className="break-words text-xl font-black tracking-tight">{event.title}</h3><p className="line-clamp-2 text-sm leading-relaxed text-muted-foreground">{event.description}</p><EventDates {...event} />
            <p className="flex items-center gap-2 text-xs text-muted-foreground"><Layers3 size={15} aria-hidden /> {event._count.categories} kategori{ballot?.status === 'SUBMITTED' ? ' · Suara terkirim' : ballot ? ` · ${ballot._count.answers} terjawab` : ''}</p>{deadline && <Countdown deadline={deadline.toISOString()} label={active ? 'Voting tutup dalam' : 'Voting buka dalam'} />}
            <Link href={href} className="v-btn v-outline mt-auto w-full justify-between">{ballot?.status === 'SUBMITTED' ? 'Lihat bukti suara' : status === 'PUBLISHED' ? 'Lihat hasil' : active && ballot ? 'Lanjutkan voting' : 'Buka event'}<ChevronRight size={17} aria-hidden /></Link>
          </div></li>;
      })}</ul>}
    </section>
  </div></Frame>;
}
