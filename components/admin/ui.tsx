import type { ReactNode } from 'react'
import Link from 'next/link'
import { z } from 'zod'
import { notFound } from 'next/navigation'
import { requirePage } from '@/lib/auth'
import { db } from '@/lib/db'
import { adminAction } from '@/app/admin/actions'
import { AdminForm } from './form'

export const statusLabels = { DRAFT: 'Draf', SCHEDULED: 'Terjadwal', OPEN: 'Dibuka', CLOSED: 'Ditutup', PUBLISHED: 'Dipublikasikan', ARCHIVED: 'Diarsipkan' }
export const typeLabels = { SINGLE: 'Tunggal', MULTIPLE: 'Jamak', PAIR: 'Pasangan' }
export const zones = { 'Asia/Jakarta': 'WIB · Jakarta', 'Asia/Makassar': 'WITA · Makassar', 'Asia/Jayapura': 'WIT · Jayapura' }
export const editable = (status: string) => status === 'DRAFT' || status === 'SCHEDULED'
export const first = (value: string | string[] | undefined) => Array.isArray(value) ? value[0] ?? '' : value ?? ''
export const validId = (value: string) => z.uuid().safeParse(value).success

export function showDate(date: Date | null, timeZone = 'Asia/Jakarta') {
  return date ? new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short', timeZone }).format(date) : '—'
}

export function dateInput(date: Date | null, timeZone: string) {
  if (!date) return ''
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en', { timeZone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).formatToParts(date).map(part => [part.type, part.value]))
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`
}

export async function loadEvent(id: string) {
  await requirePage('ADMIN')
  if (!validId(id)) notFound()
  const event = await db.event.findUnique({ where: { id }, include: { groups: { select: { id: true, name: true } } } })
  if (!event) notFound()
  return event
}

export function Heading({ title, description, children }: { title: ReactNode; description?: string; children?: ReactNode }) {
  return <header className="admin-header"><div><h1>{title}</h1>{description && <p className="muted">{description}</p>}</div>{children}</header>
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="admin-fields"><span>{label}</span>{children}</label>
}

export function Check({ label, name, value, checked }: { label: string; name: string; value?: string; checked?: boolean }) {
  return <label className="admin-checks"><input type="checkbox" name={name} value={value} defaultChecked={checked} />{label}</label>
}

export function Checks({ title, name, options, selected = [], empty = 'Belum ada pilihan.' }: {
  title: string; name: string; options: { id: string; label: string }[]; selected?: string[]; empty?: string
}) {
  const set = new Set(selected)
  return <fieldset className="admin-fieldset"><legend>{title}</legend>{options.length ? <div className="admin-grid">{options.map(item => <Check key={item.id} name={name} value={item.id} label={item.label} checked={set.has(item.id)} />)}</div> : <p className="muted">{empty}</p>}</fieldset>
}

export function EditForm({ command, id = '', eventId = '', ...props }: { command: string; id?: string; eventId?: string; children?: ReactNode; label?: string; confirm?: string; importing?: boolean }) {
  return <AdminForm action={adminAction.bind(null, command, id, eventId)} {...props} />
}

export function EventNav({ id }: { id: string }) {
  const links = [['', 'Pengaturan'], ['categories', 'Kategori'], ['candidates', 'Kandidat'], ['participation', 'Partisipasi'], ['results', 'Hasil']]
  return <nav aria-label="Kelola acara" className="admin-nav">{links.map(([section, label]) => <Link key={section} href={`/admin/events/${id}${section ? `/${section}` : ''}`}>{label}</Link>)}</nav>
}

export function Stat({ label, value }: { label: string; value: ReactNode }) {
  return <div className="card"><span className="admin-stat">{value}</span><span className="muted">{label}</span></div>
}
