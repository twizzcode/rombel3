import Link from 'next/link'
import { requirePage } from '@/lib/auth'
import { db } from '@/lib/db'
import { Checks, EditForm, Field, first, Heading } from '@/components/admin/ui'

type GroupFields = { id: string; name: string; description: string; memberships: { userId: string }[] }

function GroupEditor({ group, options }: { group?: GroupFields; options: { id: string; label: string }[] }) {
  return <EditForm command="group" id={group?.id} label={group ? 'Simpan kelompok' : 'Buat kelompok'}>
    <div className="admin-grid"><Field label="Nama kelompok"><input name="name" required maxLength={150} defaultValue={group?.name} /></Field><Field label="Deskripsi"><textarea name="description" maxLength={2000} rows={2} defaultValue={group?.description} /></Field></div>
    <Checks title="Anggota kelompok" name="userIds" options={options} selected={group?.memberships.map(row => row.userId)} empty="Tambah anggota di halaman Anggota terlebih dahulu." />
  </EditForm>
}

export default async function GroupsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requirePage('ADMIN')
  const q = first((await searchParams).q).trim().slice(0, 150)
  const [groups, members] = await Promise.all([
    db.group.findMany({ where: q ? { name: { contains: q, mode: 'insensitive' } } : {}, orderBy: { name: 'asc' }, include: { memberships: { select: { userId: true } }, _count: { select: { events: true, participants: true } } } }),
    db.user.findMany({ where: { role: 'VOTER' }, orderBy: { name: 'asc' }, select: { id: true, name: true, nim: true, isActive: true } }),
  ])
  const options = members.map(member => ({ id: member.id, label: `${member.name} · ${member.nim}${member.isActive ? '' : ' (nonaktif)'}` }))
  return <div className="admin-stack"><Heading title="Kelompok" description="Kelompok menentukan siapa yang berhak memilih. Perubahan keanggotaan tidak mengubah daftar yang sudah dikunci." />
    <details className="card" open={!groups.length && !q}><summary>Kelompok baru</summary><GroupEditor options={options} /></details>
    <form className="card admin-stack" action="/admin/groups"><Field label="Cari nama kelompok"><input name="q" defaultValue={q} maxLength={150} /></Field><div className="admin-actions"><button className="button">Cari</button><Link href="/admin/groups">Bersihkan</Link></div></form>
    {!groups.length && <p className="muted">Tidak ada kelompok untuk filter ini.</p>}
    {groups.map(group => <article className="card admin-stack" key={group.id}><h2>{group.name}</h2><p className="muted">{group.memberships.length} anggota · {group._count.events} acara</p>{group.description && <p>{group.description}</p>}
      <details><summary>Edit kelompok</summary><div className="admin-stack"><GroupEditor group={group} options={options} />
        {!group._count.events && !group._count.participants ? <EditForm command="deleteGroup" id={group.id} label="Hapus kelompok" confirm={`Hapus kelompok ${group.name}? Akun anggotanya tidak akan dihapus.`} /> : <p className="muted">Kelompok ini dipakai atau tercatat dalam acara, sehingga tidak dapat dihapus.</p>}
      </div></details>
    </article>)}
  </div>
}
