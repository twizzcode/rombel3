import Link from 'next/link'
import { db } from '@/lib/db'
import { selectionTypes } from '@/lib/admin-rules'
import { Check, Checks, editable, EditForm, Field, loadEvent, typeLabels } from '@/components/admin/ui'

type CategoryFields = { id: string; name: string; slug: string; description: string; icon: string; selectionType: keyof typeof typeLabels; minSelections: number; maxSelections: number; sortOrder: number; isRequired: boolean; candidates: { candidateId: string }[] }

function CategoryEditor({ eventId, category, candidates, order }: { eventId: string; category?: CategoryFields; candidates: { id: string; label: string }[]; order: number }) {
  return <EditForm command="category" eventId={eventId} id={category?.id} label={category ? 'Simpan kategori' : 'Tambah kategori'}>
    <div className="admin-grid">
      <Field label="Nama"><input name="name" maxLength={100} required defaultValue={category?.name} /></Field>
      <Field label="Slug"><input name="slug" maxLength={100} pattern="[a-z0-9]+(-[a-z0-9]+)*" required placeholder="paling-cantik" defaultValue={category?.slug} /></Field>
      <Field label="Ikon atau emoji"><input name="icon" maxLength={32} placeholder="★" defaultValue={category?.icon} /></Field>
      <Field label="Jenis pilihan"><select name="selectionType" defaultValue={category?.selectionType}>{selectionTypes.map(type => <option key={type} value={type}>{typeLabels[type]}</option>)}</select></Field>
      <Field label="Pilihan minimum"><input name="minSelections" type="number" min={1} max={100} required defaultValue={category?.minSelections ?? 1} /></Field>
      <Field label="Pilihan maksimum"><input name="maxSelections" type="number" min={1} max={100} required defaultValue={category?.maxSelections ?? 1} /></Field>
      <Field label="Urutan"><input name="sortOrder" type="number" min={0} max={10000} required defaultValue={category?.sortOrder ?? order} /></Field>
    </div>
    <p className="muted">Tunggal: 1 pilihan. Pasangan: tepat 2 pilihan. Jamak: maksimum minimal 2.</p>
    <Field label="Deskripsi"><textarea name="description" rows={2} maxLength={2000} defaultValue={category?.description} /></Field>
    <Check name="isRequired" label="Kategori wajib dijawab" checked={category?.isRequired ?? true} />
    <Checks name="candidateIds" title="Kandidat yang memenuhi syarat (pilih manual)" options={candidates} selected={category?.candidates.map(candidate => candidate.candidateId)} empty="Tambahkan kandidat di tab Kandidat terlebih dahulu." />
  </EditForm>
}

export default async function CategoriesPage({ params }: { params: Promise<{ id: string }> }) {
  const event = await loadEvent((await params).id)
  const [categories, candidates] = await Promise.all([
    db.category.findMany({ where: { eventId: event.id }, orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }], include: { candidates: { select: { candidateId: true, candidate: { select: { displayName: true, isActive: true } } } } } }),
    db.candidate.findMany({ where: { eventId: event.id }, orderBy: { displayName: 'asc' }, select: { id: true, displayName: true, isActive: true } }),
  ])
  const options = candidates.map(candidate => ({ id: candidate.id, label: candidate.displayName + (candidate.isActive ? '' : ' (nonaktif)') }))
  const canEdit = editable(event.status)
  return <div className="admin-stack"><h2>Kategori</h2><p className="muted">Tentukan daftar kandidat secara manual untuk setiap kategori, termasuk Cantik dan Ganteng. Kelayakan tidak ditentukan dari nama.</p>
    {canEdit && <details className="card" open={!categories.length}><summary>Kategori baru</summary><CategoryEditor eventId={event.id} candidates={options} order={Math.min(10000, (categories.at(-1)?.sortOrder ?? 0) + 1)} /></details>}
    {!candidates.length && canEdit && <p><Link href={`/admin/events/${event.id}/candidates`}>Tambahkan kandidat</Link></p>}
    {!categories.length && <p className="muted">Belum ada kategori.</p>}
    {categories.map(category => <article className="card admin-stack" key={category.id}><h3>{category.icon} {category.name}</h3><p className="muted">{typeLabels[category.selectionType]} · {category.minSelections}–{category.maxSelections} pilihan · {category.isRequired ? 'Wajib' : 'Opsional'} · Urutan {category.sortOrder}</p>
      {category.description && <p>{category.description}</p>}
      <p>Kandidat aktif: {category.candidates.filter(row => row.candidate.isActive).map(row => row.candidate.displayName).join(', ') || '—'}</p>
      {canEdit && <details><summary>Edit kategori</summary><div className="admin-stack"><CategoryEditor eventId={event.id} category={category} candidates={options} order={category.sortOrder} /><EditForm command="deleteCategory" eventId={event.id} id={category.id} label="Hapus kategori" confirm={`Hapus kategori ${category.name} dan semua aturan kelayakannya?`} /></div></details>}
    </article>)}
  </div>
}
