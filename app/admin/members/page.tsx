import Link from 'next/link'
import { requirePage } from '@/lib/auth'
import { db } from '@/lib/db'
import { Check, EditForm, Field, first, Heading, validId } from '@/components/admin/ui'

export const maxDuration = 60

type MemberFields = { id: string; nim: string | null; name: string; studyProgram: string | null; cohort: string | null; isActive: boolean }

function MemberEditor({ member }: { member?: MemberFields }) {
  return <EditForm command="member" id={member?.id} label={member ? 'Simpan anggota' : 'Tambah anggota'}>
    <div className="admin-grid">
      <Field label="NIM"><input name="nim" inputMode="numeric" required minLength={5} maxLength={32} pattern="[0-9]{5,32}" defaultValue={member?.nim ?? ''} /></Field>
      <Field label="Nama lengkap"><input name="name" required maxLength={150} defaultValue={member?.name} /></Field>
      <Field label="Program studi"><input name="studyProgram" maxLength={150} defaultValue={member?.studyProgram ?? ''} /></Field>
      <Field label="Angkatan"><input name="cohort" maxLength={150} defaultValue={member?.cohort ?? ''} /></Field>
    </div><Check name="isActive" label="Akun aktif" checked={member?.isActive ?? true} />
  </EditForm>
}

export default async function MembersPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requirePage('ADMIN')
  const params = await searchParams
  const q = first(params.q).trim().slice(0, 150)
  const groupId = first(params.group)
  const state = first(params.status)
  const studyProgram = first(params.studyProgram).trim().slice(0, 150)
  const cohort = first(params.cohort).trim().slice(0, 150)
  const [members, groups] = await Promise.all([
    db.user.findMany({ where: { role: 'VOTER', ...(q && { OR: [{ name: { contains: q, mode: 'insensitive' } }, { nim: { contains: q } }] }), ...(validId(groupId) && { memberships: { some: { groupId } } }), ...(state === 'active' || state === 'inactive' ? { isActive: state === 'active' } : {}), ...(studyProgram && { studyProgram: { contains: studyProgram, mode: 'insensitive' } }), ...(cohort && { cohort: { contains: cohort, mode: 'insensitive' } }) }, orderBy: [{ name: 'asc' }, { nim: 'asc' }], select: { id: true, nim: true, name: true, studyProgram: true, cohort: true, isActive: true, memberships: { select: { group: { select: { name: true } } } } } }),
    db.group.findMany({ orderBy: { name: 'asc' }, select: { id: true, name: true } }),
  ])
  return <div className="admin-stack"><Heading title="Anggota" description="Kelola akun pemilih, impor daftar kelas, atau atur ulang sandi." />
    <details className="card"><summary>Tambah anggota</summary><MemberEditor /></details>
    <details className="card"><summary>Impor CSV atau JSON</summary><EditForm command="import" label="Tampilkan pratinjau" importing>
      <p className="muted">Kolom wajib: <code>nim</code> dan <code>name</code>. Opsional: <code>studyProgram</code>, <code>cohort</code>, <code>isActive</code>. Simpan NIM sebagai teks agar nol di awal tidak hilang. Maksimal 100 anggota per impor.</p>
      <Field label="Format"><select name="format"><option value="csv">CSV</option><option value="json">JSON</option></select></Field>
      <Field label="Pilih file (opsional)"><input type="file" name="file" accept=".csv,.json,text/csv,application/json" /></Field>
      <Field label="Atau tempel data"><textarea name="data" rows={5} maxLength={128000} placeholder={'nim,name,studyProgram,cohort\n00123,Nama Anggota,Informatika,2025'} /></Field>
    </EditForm></details>
    <form className="card admin-stack" action="/admin/members"><div className="admin-grid"><Field label="Cari nama atau NIM"><input name="q" defaultValue={q} maxLength={150} /></Field><Field label="Kelompok"><select name="group" defaultValue={groupId}><option value="">Semua kelompok</option>{groups.map(group => <option key={group.id} value={group.id}>{group.name}</option>)}</select></Field><Field label="Status akun"><select name="status" defaultValue={state}><option value="">Semua</option><option value="active">Aktif</option><option value="inactive">Nonaktif</option></select></Field><Field label="Program studi"><input name="studyProgram" defaultValue={studyProgram} maxLength={150} /></Field><Field label="Angkatan"><input name="cohort" defaultValue={cohort} maxLength={150} /></Field></div><div className="admin-actions"><button className="button">Terapkan filter</button><Link href="/admin/members">Bersihkan</Link></div></form>
    <h2>Daftar anggota ({members.length})</h2>
    {!members.length && <p className="muted">Tidak ada anggota untuk filter ini.</p>}
    {members.map(member => <article className="card admin-stack" key={member.id}>
      <h3>{member.name} <span className="admin-tag">{member.isActive ? 'Aktif' : 'Nonaktif'}</span></h3><p className="muted">{[member.nim, member.studyProgram, member.cohort, member.memberships.map(row => row.group.name).join(', ')].filter(Boolean).join(' · ')}</p>
      <details><summary>Kelola anggota</summary><div className="admin-stack"><MemberEditor member={member} /><div className="admin-actions">
        <EditForm command="resetMember" id={member.id} label="Atur ulang sandi" confirm={`Atur ulang sandi ${member.name}? Semua sesi anggota ini akan berakhir.`} />
        <EditForm command="deleteMember" id={member.id} label="Hapus anggota" confirm={`Hapus ${member.name} secara permanen? Jika anggota sudah tercatat di acara, nonaktifkan akun sebagai gantinya.`} />
      </div></div></details>
    </article>)}
  </div>
}
