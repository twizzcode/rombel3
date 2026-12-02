import Link from 'next/link'
import { db } from '@/lib/db'
import { Check, editable, EditForm, Field, loadEvent } from '@/components/admin/ui'

export default async function CandidatesPage({ params }: { params: Promise<{ id: string }> }) {
  const event = await loadEvent((await params).id)
  const canEdit = editable(event.status)
  const [candidates, members] = await Promise.all([
    db.candidate.findMany({ where: { eventId: event.id }, orderBy: { displayName: 'asc' }, select: { id: true, userId: true, displayName: true, isActive: true, user: { select: { name: true, nim: true } }, categories: { select: { category: { select: { name: true } } } } } }),
    canEdit ? db.user.findMany({ where: { role: 'VOTER', isActive: true, memberships: { some: { group: { events: { some: { id: event.id } } } } }, candidates: { none: { eventId: event.id } } }, orderBy: { name: 'asc' }, select: { id: true, nim: true, name: true } }) : [],
  ])
  return <div className="admin-stack"><h2>Kandidat</h2><p className="muted">Nama tampil disalin saat kandidat ditambahkan. Atur kelayakan di <Link href={`/admin/events/${event.id}/categories`}>tab Kategori</Link>.</p>
    {canEdit && <section className="card admin-stack"><h3>Tambah kandidat</h3>{members.length ? <EditForm command="candidate" eventId={event.id} label="Tambah kandidat">
      <div className="admin-grid"><Field label="Anggota"><select name="userId" required defaultValue=""><option value="" disabled>Pilih anggota</option>{members.map(member => <option key={member.id} value={member.id}>{member.name} · {member.nim}</option>)}</select></Field>
      <Field label="Nama tampil (opsional)"><input name="displayName" maxLength={150} placeholder="Gunakan nama anggota" /></Field></div>
      <Check name="isActive" label="Kandidat aktif" checked />
    </EditForm> : <p className="muted">Tidak ada anggota aktif dari kelompok acara yang belum ditambahkan. <Link href={`/admin/events/${event.id}`}>Atur kelompok acara</Link> · <Link href="/admin/groups">Kelola kelompok</Link></p>}</section>}
    {!candidates.length && <p className="muted">Belum ada kandidat.</p>}
    {candidates.map(candidate => <article key={candidate.id} className="card admin-stack">
      <h3>{candidate.displayName} <span className="admin-tag">{candidate.isActive ? 'Aktif' : 'Nonaktif'}</span></h3>
      <p className="muted">{candidate.user.name} · {candidate.user.nim} · {candidate.categories.map(row => row.category.name).join(', ') || 'Belum dipilih untuk kategori'}</p>
      {canEdit && <details><summary>Edit kandidat</summary><div className="admin-stack">
        <EditForm command="candidate" eventId={event.id} id={candidate.id} label="Simpan kandidat">
          <input type="hidden" name="userId" value={candidate.userId} />
          <div className="admin-grid"><Field label="Nama tampil"><input name="displayName" maxLength={150} defaultValue={candidate.displayName} /></Field></div>
          <Check name="isActive" label="Kandidat aktif" checked={candidate.isActive} />
        </EditForm>
        <EditForm command="deleteCandidate" eventId={event.id} id={candidate.id} label="Hapus kandidat" confirm={`Hapus ${candidate.displayName} dari acara dan semua kategori?`} />
      </div></details>}
    </article>)}
  </div>
}
