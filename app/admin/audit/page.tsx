import Link from 'next/link'
import { requirePage } from '@/lib/auth'
import { db } from '@/lib/db'
import { Field, first, Heading, showDate } from '@/components/admin/ui'
import { eventStatuses } from '@/lib/admin-rules'
import { statusLabels } from '@/components/admin/ui'

const labels: Record<string, string> = {
  EVENT_DECISION: 'Catat keputusan', EVENT_CREATE: 'Buat acara', EVENT_UPDATE: 'Edit acara', EVENT_DUPLICATE: 'Duplikat acara', EVENT_STATUS: 'Ubah status acara', PARTICIPANTS_REFRESH: 'Segarkan peserta',
  CATEGORY_CREATE: 'Tambah kategori', CATEGORY_UPDATE: 'Edit kategori', CATEGORY_DELETE: 'Hapus kategori',
  CANDIDATE_CREATE: 'Tambah kandidat', CANDIDATE_UPDATE: 'Edit kandidat', CANDIDATE_DELETE: 'Hapus kandidat',
  MEMBER_CREATE: 'Tambah anggota', MEMBER_UPDATE: 'Edit anggota', MEMBER_DELETE: 'Hapus anggota', MEMBER_IMPORT: 'Impor anggota', MEMBER_PASSWORD_RESET: 'Atur ulang sandi',
  GROUP_CREATE: 'Buat kelompok', GROUP_UPDATE: 'Edit kelompok', GROUP_DELETE: 'Hapus kelompok',
}
const entities = { EVENT: 'Acara', MEMBER: 'Anggota', GROUP: 'Kelompok', CATEGORY: 'Kategori', CANDIDATE: 'Kandidat' }

function details(action: string, metadata: unknown) {
  if (!metadata || typeof metadata !== 'object') return '—'
  if (action === 'EVENT_DECISION' && 'note' in metadata && typeof metadata.note === 'string') return metadata.note
  if ((action === 'MEMBER_IMPORT' || action === 'PARTICIPANTS_REFRESH') && 'count' in metadata && typeof metadata.count === 'number') return `${metadata.count} anggota`
  if (action === 'EVENT_STATUS' && 'from' in metadata && 'to' in metadata) {
    const from = eventStatuses.find(value => value === metadata.from)
    const to = eventStatuses.find(value => value === metadata.to)
    if (from && to) return `${statusLabels[from]} menjadi ${statusLabels[to]}`
  }
  return '—'
}

export default async function AuditPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requirePage('ADMIN')
  const query = await searchParams
  const type = Object.keys(entities).find(value => value === first(query.type))
  const action = Object.keys(labels).find(value => value === first(query.action))
  const page = Math.min(100000, Math.max(1, Number.parseInt(first(query.page), 10) || 1))
  const logs = await db.auditLog.findMany({ where: { action: action ?? { in: Object.keys(labels) }, entityType: type ?? { in: Object.keys(entities) } }, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], skip: (page - 1) * 50, take: 51, select: { id: true, entityType: true, entityId: true, action: true, metadata: true, createdAt: true, actor: { select: { name: true } } } })
  function pageUrl(page: number) { return `/admin/audit?${new URLSearchParams({ ...(type && { type }), ...(action && { action }), page: String(page) })}` }
  return <div className="admin-stack"><Heading title="Log audit" description="Riwayat perubahan admin. Sandi dan isi suara tidak dicatat." />
    <form className="card admin-stack" action="/admin/audit"><div className="admin-grid"><Field label="Entitas"><select name="type" defaultValue={type ?? ''}><option value="">Semua</option>{Object.entries(entities).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></Field><Field label="Aksi"><select name="action" defaultValue={action ?? ''}><option value="">Semua</option>{Object.entries(labels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></Field></div><div className="admin-actions"><button className="button">Terapkan filter</button><Link href="/admin/audit">Bersihkan</Link></div></form>
    <section className="card admin-stack">{logs.length ? <div className="admin-table"><table><caption>Perubahan tercatat</caption><thead><tr><th scope="col">Waktu</th><th scope="col">Admin</th><th scope="col">Aksi</th><th scope="col">Entitas</th><th scope="col">Rincian</th></tr></thead><tbody>{logs.slice(0, 50).map(log => <tr key={log.id}><td>{showDate(log.createdAt)}</td><td>{log.actor.name}</td><td>{labels[log.action]}</td><td title={log.entityId}>{entities[log.entityType as keyof typeof entities]}</td><td>{details(log.action, log.metadata)}</td></tr>)}</tbody></table></div> : <p className="muted">Belum ada log untuk filter ini.</p>}
      <nav className="admin-actions" aria-label="Halaman log audit">{page > 1 && <Link href={pageUrl(page - 1)}>Sebelumnya</Link>}<span>Halaman {page}</span>{logs.length > 50 && <Link href={pageUrl(page + 1)}>Berikutnya</Link>}</nav>
    </section>
  </div>
}
