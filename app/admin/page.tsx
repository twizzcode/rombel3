import Link from 'next/link'
import { requirePage } from '@/lib/auth'
import { db } from '@/lib/db'
import { Heading, Stat, showDate, statusLabels } from '@/components/admin/ui'

export default async function AdminHome() {
  const user = await requirePage('ADMIN')
  const [events, open, voters, groups, recent] = await Promise.all([
    db.event.count(), db.event.count({ where: { status: 'OPEN' } }), db.user.count({ where: { role: 'VOTER', isActive: true } }),
    db.group.count(), db.event.findMany({ take: 6, orderBy: { updatedAt: 'desc' }, select: { id: true, title: true, status: true, updatedAt: true } }),
  ])
  return <div className="admin-stack">
    <Heading title={`Halo, ${user.name}`} description="Pantau dan kelola pemungutan suara kelas."><Link href="/admin/events/new" className="button">Buat acara</Link></Heading>
    <section className="admin-grid" aria-label="Ringkasan"><Stat label="Total acara" value={events} /><Stat label="Berstatus dibuka" value={open} /><Stat label="Anggota aktif" value={voters} /><Stat label="Kelompok" value={groups} /></section>
    <section className="card admin-stack"><h2>Acara terakhir diperbarui</h2>{recent.length ? <div className="admin-table"><table><thead><tr><th scope="col">Acara</th><th scope="col">Status</th><th scope="col">Diperbarui</th></tr></thead><tbody>{recent.map(event => <tr key={event.id}><td><Link href={`/admin/events/${event.id}`}>{event.title}</Link></td><td>{statusLabels[event.status]}</td><td>{showDate(event.updatedAt)}</td></tr>)}</tbody></table></div> : <p className="muted">Belum ada acara. Buat acara pertama untuk mulai.</p>}</section>
  </div>
}
