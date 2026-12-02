import Link from 'next/link'
import { db } from '@/lib/db'
import { editable, EditForm, Field, first, loadEvent, showDate, Stat, validId } from '@/components/admin/ui'

const statuses = { NOT_STARTED: 'Belum mulai', IN_PROGRESS: 'Sedang mengisi', SUBMITTED: 'Terkirim' }

export default async function ParticipationPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const event = await loadEvent((await params).id)
  const query = await searchParams
  const q = first(query.q).trim().slice(0, 150).toLowerCase()
  const groupId = first(query.group)
  const state = first(query.status)
  const url = `/admin/events/${event.id}/participation`
  const [participants, ballots] = await Promise.all([
    db.eventParticipant.findMany({ where: { eventId: event.id, isEligible: true }, select: { userId: true, groupId: true, group: { select: { name: true } }, user: { select: { name: true, nim: true, isActive: true } } }, orderBy: { user: { name: 'asc' } } }),
    db.ballot.findMany({ where: { eventId: event.id }, select: { voterId: true, status: true, submittedAt: true } }),
  ])
  const byVoter = new Map(ballots.map(row => [row.voterId, row]))
  const roster = participants.map(row => {
    const ballot = byVoter.get(row.userId)
    const status = ballot?.status === 'SUBMITTED' ? 'SUBMITTED' : ballot ? 'IN_PROGRESS' : 'NOT_STARTED'
    return { ...row, status, submittedAt: ballot?.submittedAt ?? null } as const
  })
  const votes = roster.filter(row => row.status === 'SUBMITTED').length
  const percentage = participants.length ? votes / participants.length * 100 : 0
  const rows = roster.filter(row => (!validId(groupId) || row.groupId === groupId) && (!q || row.user.name.toLowerCase().includes(q) || row.user.nim?.includes(q)) && (!Object.hasOwn(statuses, state) || row.status === state))
  return <div className="admin-stack"><h2>Partisipasi</h2>
    <section className="admin-grid" aria-label="Ringkasan partisipasi"><Stat label="Peserta berhak memilih" value={participants.length} /><Stat label="Suara terkirim" value={votes} /><Stat label="Belum mengirim" value={participants.length - votes} /><Stat label="Tingkat partisipasi" value={`${percentage.toLocaleString('id-ID', { maximumFractionDigits: 1 })}%`} /></section>
    <p className="muted">Hanya status pengiriman yang terlihat. Pilihan individu tidak ditampilkan.</p>
    {editable(event.status) && <section className="card admin-stack"><p>Perbarui daftar dari kelompok yang dipilih. Daftar akan disegarkan dan dikunci saat acara dibuka.</p><EditForm command="participants" id={event.id} label="Segarkan daftar peserta" /></section>}
    <form className="card admin-stack" action={url}><div className="admin-grid"><Field label="Cari nama atau NIM"><input name="q" defaultValue={q} maxLength={150} /></Field><Field label="Kelompok snapshot"><select name="group" defaultValue={groupId}><option value="">Semua kelompok</option>{event.groups.map(group => <option key={group.id} value={group.id}>{group.name}</option>)}</select></Field><Field label="Pengiriman"><select name="status" defaultValue={state}><option value="">Semua</option>{Object.entries(statuses).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></Field></div><div className="admin-actions"><button className="button">Terapkan filter</button><Link href={url}>Bersihkan</Link></div></form>
    <section className="card admin-stack">{rows.length ? <div className="admin-table"><table><caption>Daftar peserta ({rows.length})</caption><thead><tr><th scope="col">Anggota</th><th scope="col">NIM</th><th scope="col">Kelompok</th><th scope="col">Pengiriman</th><th scope="col">Waktu kirim</th></tr></thead><tbody>{rows.map(row => <tr key={row.userId}><td>{row.user.name}{!row.user.isActive && ' (nonaktif)'}</td><td>{row.user.nim ?? '—'}</td><td>{row.group?.name ?? '—'}</td><td>{statuses[row.status]}</td><td>{showDate(row.submittedAt, event.timezone)}</td></tr>)}</tbody></table></div> : <p className="muted">Tidak ada peserta untuk filter ini.</p>}</section>
  </div>
}
