'use server'

import { createHash } from 'node:crypto'
import { revalidatePath } from 'next/cache'
import { requirePage } from '@/lib/auth'
import * as admin from '@/lib/admin'
import type { ActionState } from '@/components/admin/form'

const offsets: Record<string, string> = { 'Asia/Jakarta': '+07:00', 'Asia/Makassar': '+08:00', 'Asia/Jayapura': '+09:00' }

export async function adminAction(command: string, id: string, eventId: string, previous: ActionState, form: FormData): Promise<ActionState> {
  const actor = await requirePage('ADMIN')
  const str = (key: string) => String(form.get(key) ?? '')
  const list = (key: string) => form.getAll(key).map(String)
  const checked = (key: string) => form.get(key) === 'on'
  const num = (key: string) => str(key) ? Number(str(key)) : NaN
  const timezone = str('timezone')
  const date = (key: string) => {
    const value = str(key)
    if (!value || !offsets[timezone]) return value
    return /^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(value) ? `${value}:00${offsets[timezone]}` : `${value}${offsets[timezone]}`
  }
  const state: ActionState = { message: 'Perubahan disimpan.' }
  try {
    switch (command) {
      case 'event': {
        const event = await admin.saveEvent(actor.id, {
          title: str('title'), slug: str('slug'), description: str('description'), bannerUrl: str('bannerUrl'),
          startsAt: date('startsAt'), endsAt: date('endsAt'), timezone,
          allowSelfVote: checked('allowSelfVote'), allowAbstain: checked('allowAbstain'), resultsVisibility: str('resultsVisibility'), groupIds: list('groupIds'),
        }, id || undefined)
        if (!id) state.href = `/admin/events/${event.id}`
        break
      }
      case 'duplicate': {
        const event = await admin.duplicateEvent(actor.id, id)
        state.href = `/admin/events/${event.id}`
        break
      }
      case 'transition': await admin.transitionEvent(actor.id, id, str('status')); break
      case 'participants': await admin.refreshParticipants(actor.id, id); break
      case 'decision': await admin.recordDecision(actor.id, id, str('note')); break
      case 'category': await admin.saveCategory(actor.id, eventId, {
        name: str('name'), slug: str('slug'), description: str('description'), icon: str('icon'), sortOrder: num('sortOrder'), selectionType: str('selectionType'),
        minSelections: num('minSelections'), maxSelections: num('maxSelections'), isRequired: checked('isRequired'), candidateIds: list('candidateIds'),
      }, id || undefined); break
      case 'deleteCategory': await admin.deleteCategory(actor.id, eventId, id); break
      case 'candidate': await admin.saveCandidate(actor.id, eventId, {
        userId: str('userId'), displayName: str('displayName'), isActive: checked('isActive'),
      }, id || undefined); break
      case 'deleteCandidate': await admin.deleteCandidate(actor.id, eventId, id); break
      case 'member': {
        const member = await admin.saveMember(actor.id, { nim: str('nim'), name: str('name'), studyProgram: str('studyProgram'), cohort: str('cohort'), isActive: checked('isActive') }, id || undefined)
        if (member.password) state.credentials = [{ nim: member.nim, password: member.password }]
        break
      }
      case 'deleteMember': await admin.deleteMember(actor.id, id); break
      case 'resetMember': state.credentials = [await admin.resetMemberPassword(actor.id, id)]; break
      case 'group': await admin.saveGroup(actor.id, { name: str('name'), description: str('description'), userIds: list('userIds') }, id || undefined); break
      case 'deleteGroup': await admin.deleteGroup(actor.id, id); break
      case 'import': {
        const format = str('format')
        if (format !== 'csv' && format !== 'json') throw new admin.AdminError('Pilih format CSV atau JSON.')
        const file = form.get('file')
        if (file instanceof File && file.size > 128_000) throw new admin.AdminError('Ukuran file maksimal 128 KB.')
        const raw = file instanceof File && file.size ? await file.text() : str('data')
        if (Buffer.byteLength(raw) > 128_000) throw new admin.AdminError('Ukuran data maksimal 128 KB.')
        const digest = createHash('sha256').update(`${format}:${raw}`).digest('hex')
        if (str('intent') === 'confirm') {
          if (!previous.preview || previous.digest !== digest) throw new admin.AdminError('Data berubah. Buat pratinjau baru.')
          state.credentials = await admin.importMembers(actor.id, raw, format, previous.preview.rows.map(row => row.nim))
          state.message = `${state.credentials.length} anggota berhasil diimpor.`
        } else {
          const preview = await admin.previewMembers(raw, format)
          return { preview, digest }
        }
        break
      }
      default: throw new admin.AdminError('Aksi tidak tersedia.')
    }
  } catch (error) {
    const code = typeof error === 'object' && error && 'code' in error ? error.code : null
    return { error: error instanceof admin.AdminError ? error.message : code === 'P2002' ? 'Data sudah digunakan. Periksa NIM, nama kelompok, slug, atau kandidat.' : code === 'P2025' || code === 'P2003' ? 'Data tidak ditemukan atau masih terhubung ke data lain.' : 'Perubahan gagal. Coba lagi.' }
  }
  revalidatePath('/admin', 'layout')
  revalidatePath('/events')
  return state
}
