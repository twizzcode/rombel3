import Link from 'next/link'
import { requirePage } from '@/lib/auth'
import { db } from '@/lib/db'
import { EditForm, Field, first, Heading, showDate, statusLabels } from '@/components/admin/ui'
import { eventStatuses } from '@/lib/admin-rules'

export default async function EventsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requirePage('ADMIN')
  const params = await searchParams
  const search = first(params.q).trim().slice(0, 150)
  const status = eventStatuses.find(value => value === first(params.status))
  const events = await db.event.findMany({ where: { ...(status && { status }), ...(search && { title: { contains: search, mode: 'insensitive' } }) }, orderBy: { updatedAt: 'desc' }, select: { id: true, title: true, status: true, startsAt: true, endsAt: true, timezone: true } })
  return <div className="admin-stack">
    <Heading title="Acara" description="Atur jadwal dan siapkan pemungutan suara."><Link href="/admin/events/new" className="button">Buat acara</Link></Heading>
    <form className="card admin-stack" action="/admin/events"><div className="admin-grid"><Field label="Cari judul"><input name="q" defaultValue={search} maxLength={150} /></Field><Field label="Status"><select name="status" defaultValue={status ?? ''}><option value="">Semua status</option>{eventStatuses.map(value => <option key={value} value={value}>{statusLabels[value]}</option>)}</select></Field></div><div className="admin-actions"><button className="button">Terapkan filter</button><Link href="/admin/events">Bersihkan</Link></div></form>
    {!events.length && <p className="card muted">Tidak ada acara untuk filter ini.</p>}
    <div className="admin-grid">{events.map(event => <article className="card admin-stack" key={event.id}>
      <span className="admin-tag">{statusLabels[event.status]}</span><h2><Link href={`/admin/events/${event.id}`}>{event.title}</Link></h2>
      <p className="muted">Mulai: {showDate(event.startsAt, event.timezone)}<br />Selesai: {showDate(event.endsAt, event.timezone)}</p>
      <EditForm command="duplicate" id={event.id} label="Duplikat sebagai draf" />
    </article>)}</div>
  </div>
}
