import { requirePage } from '@/lib/auth'
import { db } from '@/lib/db'
import { EventForm } from '@/components/admin/event-form'
import { Heading } from '@/components/admin/ui'

export default async function NewEventPage() {
  await requirePage('ADMIN')
  const groups = await db.group.findMany({ orderBy: { name: 'asc' }, select: { id: true, name: true } })
  return <div className="admin-stack"><Heading title="Buat acara" description="Mulai dari draf. Tambahkan kategori dan kandidat sebelum membuka voting." /><section className="card"><EventForm groups={groups} /></section></div>
}
