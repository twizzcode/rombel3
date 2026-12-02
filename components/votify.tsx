import Link from 'next/link';
import { ArrowLeft, ArrowUpRight, CalendarDays, CircleAlert, Vote } from 'lucide-react';
import type { ReactNode } from 'react';
import { Button } from './ui/button';

export function Brand() {
  return <Link href="/" className="inline-flex items-center gap-2.5 rounded-lg text-xl font-black tracking-tight"><span className="grid size-9 place-items-center rounded-xl bg-primary text-primary-foreground"><Vote size={21} aria-hidden /></span>Votify<span aria-hidden className="-ml-2 text-accent">.</span></Link>;
}

export function Frame({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return <div className="flex min-h-svh flex-col"><a href="#main-content" className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-background focus:p-3">Lewati ke konten utama</a><header className="border-b border-border bg-background"><div className="wrap flex min-h-18 items-center justify-between gap-2"><Brand />{action}</div></header><main id="main-content" className="flex-1">{children}</main><footer className="border-t border-border"><div className="wrap flex flex-wrap items-center justify-between gap-2 py-5 text-xs text-muted-foreground"><span>VOTIFY / PLATFORM VOTING ROMBEL</span><span>Suara kamu, pilihan kamu.</span></div></footer></div>;
}

export function BackLink({ href, children }: { href: string; children: ReactNode }) {
  return <Link href={href} className="mb-5 inline-flex min-h-10 items-center gap-2 rounded-md text-sm font-semibold text-muted-foreground hover:text-foreground"><ArrowLeft size={16} aria-hidden />{children}</Link>;
}

export function Notice({ title, children }: { title: string; children: ReactNode }) {
  return <section className="panel grid justify-items-start gap-3 p-6 sm:p-8"><span className="grid size-11 place-items-center rounded-xl bg-muted text-primary"><CircleAlert size={22} aria-hidden /></span><h2 className="text-xl font-bold">{title}</h2><div className="text-sm leading-relaxed text-muted-foreground">{children}</div></section>;
}

const eventLabels: Record<string, string> = { DRAFT: 'Draf', SCHEDULED: 'Segera dibuka', OPEN: 'Voting dibuka', CLOSED: 'Voting ditutup', PUBLISHED: 'Hasil tersedia', ARCHIVED: 'Diarsipkan' };

export function eventStatus(event: { status: string; startsAt: Date | null; endsAt: Date | null }, open: boolean) {
  if (open) return 'OPEN';
  if (event.status !== 'OPEN' && event.status !== 'SCHEDULED') return event.status;
  return event.endsAt && event.endsAt <= new Date() ? 'CLOSED' : 'SCHEDULED';
}

export function Status({ status }: { status: string }) {
  const color = status === 'OPEN' ? 'border-emerald-300/30 bg-emerald-300/10 text-emerald-200' : status === 'PUBLISHED' ? 'border-primary/30 bg-primary/15 text-accent' : 'border-border bg-muted text-muted-foreground';
  return <span className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-bold ${color}`}><span className="size-1.5 rounded-full bg-current" aria-hidden />{eventLabels[status] ?? status}</span>;
}

export function formatDate(value: Date, timeZone: string) {
  return new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short', timeZone }).format(value);
}

export function EventDates({ startsAt, endsAt, timezone }: { startsAt: Date | null; endsAt: Date | null; timezone: string }) {
  if (!startsAt && !endsAt) return null;
  return <p className="flex items-start gap-2 text-sm text-muted-foreground"><CalendarDays size={16} className="mt-0.5 shrink-0" aria-hidden /><span>{startsAt ? formatDate(startsAt, timezone) : 'Waktu mulai belum ditentukan'}{endsAt && ` – ${formatDate(endsAt, timezone)}`} <span className="whitespace-nowrap">({timezone})</span></span></p>;
}

export function ActionLink({ href, children }: { href: string; children: ReactNode }) {
  return <Button asChild><Link href={href}>{children}<ArrowUpRight size={16} aria-hidden /></Link></Button>;
}

export function Media({ src, className }: { src: string | null; className: string }) {
  if (!src || !/^https?:\/\/|^\/(?![\/\\])/i.test(src)) return null;
  // eslint-disable-next-line @next/next/no-img-element -- Event uploads have no fixed image origin.
  return <img src={src} alt="" className={className} loading="lazy" referrerPolicy="no-referrer" />;
}
