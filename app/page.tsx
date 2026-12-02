import Link from 'next/link';
import { ArrowDown, ArrowUpRight, BadgeCheck, Fingerprint, Layers3, LockKeyhole, Sparkles, Vote } from 'lucide-react';
import { currentUser } from '@/lib/auth';
import { db } from '@/lib/db';
import { isOpen } from '@/lib/voting';
import { Countdown } from '@/components/countdown';
import { ActionLink, EventDates, eventStatus, Frame, Media, Notice, Status } from '@/components/votify';

const steps = [
  { position: '01', icon: Fingerprint, title: 'Masuk dengan akunmu', detail: 'Gunakan NIM dan kata sandi yang diberikan panitia.' },
  { position: '02', icon: Vote, title: 'Pilih di tiap kategori', detail: 'Temukan kandidat yang paling cocok untuk tiap kategori.' },
  { position: '03', icon: BadgeCheck, title: 'Periksa dan kirim', detail: 'Pastikan pilihanmu sudah tepat sebelum mengirim suara.' },
];

export default async function Home() {
  const [user, events] = await Promise.all([
    currentUser(),
    db.event.findMany({
      where: { status: { in: ['SCHEDULED', 'OPEN', 'CLOSED', 'PUBLISHED'] } },
      orderBy: [{ startsAt: 'desc' }, { createdAt: 'desc' }],
      select: { id: true, title: true, description: true, bannerUrl: true, status: true, startsAt: true, endsAt: true, timezone: true, _count: { select: { categories: true } } },
    }),
  ]);
  const href = user?.mustChangePassword ? '/change-password' : user?.role === 'ADMIN' ? '/admin' : user ? '/dashboard' : '/login';
  const action = user ? 'Buka dashboard' : 'Masuk';
  return <Frame action={<Link className="v-btn v-outline" href={href}>{action}<ArrowUpRight size={15} aria-hidden /></Link>}>
    <section className="relative isolate overflow-hidden border-b border-border">
      <div className="v-grid pointer-events-none absolute inset-0 -z-10 opacity-60 [mask-image:radial-gradient(ellipse_at_65%_45%,black,transparent_85%)]" aria-hidden />
      <div className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_80%_32%,#352155,transparent_55%)] opacity-75" aria-hidden />
      <div className="wrap grid items-center gap-2 py-14 sm:py-20 md:grid-cols-[1.15fr_1fr] md:gap-8 lg:min-h-[37rem]">
        <div className="relative z-10">
          <p className="eyebrow mb-6 inline-flex items-center gap-2 rounded-full border border-primary/25 bg-primary/10 px-3 py-1.5"><Sparkles size={14} aria-hidden /> Voting rombel digital</p>
          <h1 className="text-[clamp(3rem,8vw,6.5rem)] font-black leading-[.91] tracking-[-.075em]">Your Class.<br /> Your Choice.<br /> <span className="text-accent">Your Vote.</span></h1>
          <p className="mt-6 max-w-md text-base leading-relaxed text-muted-foreground sm:text-lg">Tentukan siapa yang paling layak mendapatkan spotlight di rombelmu!</p>
          <div className="mt-7 flex flex-wrap items-center gap-3"><ActionLink href={href}>{user ? action : 'Mulai voting'}</ActionLink><Link href="#cara-voting" className="v-btn v-outline"><ArrowDown size={16} aria-hidden /> Cara voting</Link></div>
        </div>
        <div className="relative mx-auto grid aspect-square w-full max-w-[26rem] place-items-center" aria-hidden>
          <div className="absolute inset-6 rounded-full border border-dashed border-primary/40" /><div className="hero-orbit absolute inset-[14%] rounded-full border border-primary/30" /><div className="absolute inset-[23%] rounded-full border border-primary/20" />
          <div className="absolute left-[14%] top-[23%] size-2 rounded-full bg-[#caff81] shadow-[0_0_16px_#caff81]" /><div className="absolute bottom-[17%] right-[20%] size-2 rounded-full bg-[#f5acfd] shadow-[0_0_16px_#f5acfd]" />
          <span className="absolute right-[1%] top-[14%] rounded-lg border border-primary/30 bg-[#211831] px-3 py-2 font-mono text-[.62rem] tracking-widest text-accent">VOTIFY // 01</span>
          <div className="relative grid aspect-square w-[43%] rotate-[-12deg] place-items-center rounded-[26%] border border-[#e1d2ff] bg-linear-to-br from-[#dfcdff] via-[#aa86fa] to-[#7c50db] text-[#211047] shadow-[0_0_60px_#9868eb80,10px_12px_0_#4d2c89]">
            <Vote className="size-[53%]" strokeWidth={1.55} />
          </div>
          <span className="absolute bottom-[12%] left-[2%] flex items-center gap-2 rounded-lg border border-border bg-[#161421] px-3 py-2 font-mono text-[.62rem] tracking-widest text-secondary"><LockKeyhole size={12} /> SUARA DIKUNCI</span>
        </div>
      </div>
    </section>
    <section className="border-b border-border" aria-labelledby="agenda-title"><div className="wrap py-12 sm:py-16">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3"><div><p className="eyebrow mb-3">Agenda rombel</p><h2 id="agenda-title" className="v-title">Event voting</h2></div><span className="rounded-full border border-border px-3 py-1.5 text-xs text-muted-foreground">{events.length} event</span></div>
      {events.length === 0 ? <Notice title="Belum ada event voting">Cek kembali nanti untuk melihat jadwal voting terbaru.</Notice> : <ul className="grid gap-4 md:grid-cols-2">{events.map(event => {
        const active = isOpen(event);
        const status = eventStatus(event, active);
        const deadline = active ? event.endsAt : status === 'SCHEDULED' && event.startsAt && event.startsAt > new Date() ? event.startsAt : null;
        return <li key={event.id} className="panel isolate flex min-w-0 flex-col items-start gap-3 overflow-hidden p-5">
          <div className="v-grid relative isolate -mx-5 -mt-5 mb-1 flex min-h-24 w-[calc(100%+2.5rem)] items-start border-b border-border bg-[#1c1530] p-5"><Media src={event.bannerUrl} className="absolute inset-0 -z-10 size-full object-cover opacity-55" /><Status status={status} /></div>
          <h3 className="break-words text-xl font-black tracking-tight">{event.title}</h3><p className="line-clamp-2 text-sm leading-relaxed text-muted-foreground">{event.description}</p><EventDates {...event} /><p className="flex items-center gap-2 text-xs text-muted-foreground"><Layers3 size={15} aria-hidden />{event._count.categories} kategori</p>{deadline && <Countdown deadline={deadline.toISOString()} label={active ? 'Voting tutup dalam' : 'Voting buka dalam'} />}
        </li>;
      })}</ul>}
    </div></section>
    <section id="cara-voting" className="wrap scroll-mt-4 py-12 sm:py-16"><p className="eyebrow mb-3">Panduan singkat</p><h2 className="v-title">Tiga langkah, satu suara.</h2><ol className="mt-7 grid gap-3 md:grid-cols-3">{steps.map(({ position, icon: Icon, title, detail }) => <li className="panel p-5" key={position}><div className="mb-5 flex items-center justify-between"><span className="grid size-11 place-items-center rounded-xl bg-primary/10 text-accent"><Icon size={22} aria-hidden /></span><span className="font-mono text-sm tracking-widest text-muted-foreground">/{position}</span></div><h3 className="font-bold">{title}</h3><p className="mt-1 text-sm leading-relaxed text-muted-foreground">{detail}</p></li>)}</ol></section>
  </Frame>;
}
