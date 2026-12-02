import 'server-only'
import { randomBytes } from 'node:crypto'
import { hash } from 'bcryptjs'
import { z } from 'zod'
import { db } from '@/lib/db'
import type { Prisma } from '@/generated/prisma/client'
import { canServeVoters, eventStatuses, selectionTypes, transitions, validBounds } from './admin-rules'
import { parseMemberImport, memberInput, type ImportPreview } from './admin-import'

export class AdminError extends Error {}
const uuid = z.uuid()
const ids = z.array(uuid).max(2000).transform(values => [...new Set(values)])
const slug = z.string().trim().min(1).max(100).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
const url = z.string().trim().max(2048).refine(value => {
  if (!value) return true
  try { return ['http:', 'https:'].includes(new URL(value).protocol) } catch { return false }
}).nullable().transform(value => value || null)
const date = z.union([z.literal(''), z.iso.datetime({ offset: true }), z.date()]).nullable().transform(value => value ? new Date(value) : null)
const eventInput = z.object({
  title: z.string().trim().min(1).max(150), slug, description: z.string().trim().max(5000), bannerUrl: url,
  startsAt: date, endsAt: date, timezone: z.string().max(64).refine(value => {
    try { new Intl.DateTimeFormat('id-ID', { timeZone: value }); return true } catch { return false }
  }), allowSelfVote: z.boolean(), allowAbstain: z.boolean(), resultsVisibility: z.enum(['WINNERS', 'FULL']), groupIds: ids,
}).refine(input => !input.startsAt || !input.endsAt || input.startsAt < input.endsAt)
const categoryInput = z.object({
  name: z.string().trim().min(1).max(100), slug, description: z.string().trim().max(2000), icon: z.string().trim().max(32),
  selectionType: z.enum(selectionTypes), minSelections: z.number().int().max(100), maxSelections: z.number().int().max(100),
  sortOrder: z.number().int().min(0).max(10000), isRequired: z.boolean(), candidateIds: ids,
}).refine(input => validBounds(input.selectionType, input.minSelections, input.maxSelections))
const candidateInput = z.object({ userId: uuid, displayName: z.string().trim().max(150), isActive: z.boolean() }).strict()
const groupInput = z.object({ name: z.string().trim().min(1).max(150), description: z.string().trim().max(2000), userIds: ids })

function parse<T>(schema: z.ZodType<T>, value: unknown, message = 'Data tidak valid. Periksa isian Anda.') {
  const result = schema.safeParse(value)
  if (!result.success) throw new AdminError(message)
  return result.data
}

async function audit(tx: Prisma.TransactionClient, actorId: string, action: string, entityType: string, entityId: string, metadata: Prisma.InputJsonObject = {}) {
  await tx.auditLog.create({ data: { actorId, action, entityType, entityId, metadata } })
}

// API callers must authenticate actorId as an active administrator before calling mutations.
async function eventLock(tx: Prisma.TransactionClient, id: string, editable = true) {
  await tx.$queryRaw`SELECT id FROM "Event" WHERE id = ${id}::uuid FOR UPDATE`
  const event = await tx.event.findUnique({ where: { id } })
  if (!event) throw new AdminError('Acara tidak ditemukan.')
  if (editable && event.status !== 'DRAFT' && event.status !== 'SCHEDULED') throw new AdminError('Konfigurasi terkunci sejak acara dibuka.')
  return event
}

async function snapshot(tx: Prisma.TransactionClient, eventId: string) {
  const members = await tx.groupMembership.findMany({
    where: { group: { events: { some: { id: eventId } } }, user: { isActive: true, role: 'VOTER' } },
    orderBy: { groupId: 'asc' }, select: { userId: true, groupId: true },
  })
  const unique = new Map<string, (typeof members)[number]>()
  for (const member of members) if (!unique.has(member.userId)) unique.set(member.userId, member)
  await tx.eventParticipant.deleteMany({ where: { eventId } })
  if (unique.size) await tx.eventParticipant.createMany({ data: [...unique.values()].map(member => ({ eventId, ...member })) })
  return [...unique.keys()]
}

export async function saveEvent(actorId: string, value: unknown, id?: string) {
  const { groupIds, ...data } = parse(eventInput, value, 'Periksa judul, slug, URL, zona waktu, dan urutan jadwal acara.')
  if (id) parse(uuid, id)
  return db.$transaction(async tx => {
    if (id) {
      const existing = await eventLock(tx, id)
      if (existing.status === 'SCHEDULED' && (!data.startsAt || !data.endsAt)) throw new AdminError('Acara terjadwal memerlukan waktu mulai dan selesai.')
    }
    const groups = groupIds.map(id => ({ id }))
    const event = id
      ? await tx.event.update({ where: { id }, data: { ...data, groups: { set: groups } } })
      : await tx.event.create({ data: { ...data, createdBy: actorId, groups: { connect: groups } } })
    // New rows are exclusively owned by this transaction until commit.
    await snapshot(tx, event.id)
    await audit(tx, actorId, id ? 'EVENT_UPDATE' : 'EVENT_CREATE', 'EVENT', event.id)
    return event
  })
}

export async function refreshParticipants(actorId: string, eventId: string) {
  parse(uuid, eventId)
  return db.$transaction(async tx => {
    await eventLock(tx, eventId)
    const count = (await snapshot(tx, eventId)).length
    await audit(tx, actorId, 'PARTICIPANTS_REFRESH', 'EVENT', eventId, { count })
    return count
  })
}

export async function transitionEvent(actorId: string, eventId: string, target: unknown) {
  parse(uuid, eventId)
  const status = parse(z.enum(eventStatuses), target)
  return db.$transaction(async tx => {
    const event = await eventLock(tx, eventId, false)
    const [{ now }] = await tx.$queryRaw<{ now: Date }[]>`SELECT clock_timestamp() AS now`
    const available: readonly string[] = transitions[event.status]
    if (!available.includes(status)) throw new AdminError('Perubahan status tidak diizinkan.')
    if (status === 'SCHEDULED') {
      if (!event.startsAt || !event.endsAt || event.endsAt <= now) throw new AdminError('Isi jadwal mulai dan selesai yang belum berlalu.')
      await snapshot(tx, eventId)
    }
    if (status === 'OPEN') {
      if (!event.endsAt || event.endsAt <= now) throw new AdminError('Atur waktu selesai di masa mendatang sebelum membuka voting.')
      // Refresh at open, then keep the roster fixed for all later states.
      const voters = await snapshot(tx, eventId)
      if (!voters.length) throw new AdminError('Pilih kelompok dengan setidaknya satu pemilih aktif.')
      const activeCandidates = await tx.candidate.findMany({ where: { eventId, isActive: true }, select: { displayName: true, userId: true } })
      const voterSet = new Set(voters)
      const outside = activeCandidates.find(candidate => !voterSet.has(candidate.userId))
      if (outside) throw new AdminError(`Kandidat ${outside.displayName} bukan peserta aktif. Nonaktifkan kandidat atau masukkan anggotanya ke kelompok acara.`)
      const categories = await tx.category.findMany({ where: { eventId }, select: {
        name: true, selectionType: true, minSelections: true, maxSelections: true,
        candidates: { where: { candidate: { isActive: true } }, select: { candidate: { select: { userId: true } } } },
      } })
      if (!categories.length) throw new AdminError('Tambahkan setidaknya satu kategori.')
      for (const category of categories) {
        if (!validBounds(category.selectionType, category.minSelections, category.maxSelections)) throw new AdminError(`Batas pilihan kategori ${category.name} tidak valid.`)
        if (!canServeVoters(voters, category.candidates.map(row => row.candidate.userId), category.minSelections, event.allowSelfVote)) {
          throw new AdminError(`Kandidat aktif yang memenuhi syarat tidak cukup di kategori ${category.name}. Periksa juga aturan memilih diri sendiri.`)
        }
      }
    }
    const updated = await tx.event.update({ where: { id: eventId }, data: { status } })
    await audit(tx, actorId, 'EVENT_STATUS', 'EVENT', eventId, { from: event.status, to: status })
    return updated
  })
}

export async function recordDecision(actorId: string, eventId: string, value: unknown) {
  parse(uuid, eventId)
  const note = parse(z.string().trim().min(10).max(2000), value, 'Catatan keputusan harus berisi 10–2000 karakter.')
  await db.$transaction(async tx => {
    await eventLock(tx, eventId, false)
    await audit(tx, actorId, 'EVENT_DECISION', 'EVENT', eventId, { note })
  })
}

export async function duplicateEvent(actorId: string, eventId: string) {
  parse(uuid, eventId)
  return db.$transaction(async tx => {
    const source = await eventLock(tx, eventId, false)
    const { title, slug: sourceSlug, description, bannerUrl, timezone, allowSelfVote, allowAbstain, resultsVisibility } = source
    const groups = await tx.group.findMany({ where: { events: { some: { id: eventId } } }, select: { id: true } })
    const event = await tx.event.create({ data: {
      title: `${title.slice(0, 139)} (Salinan)`, slug: `${sourceSlug.slice(0, 82).replace(/-+$/, '')}-salinan-${randomBytes(4).toString('hex')}`,
      description, bannerUrl, timezone, allowSelfVote, allowAbstain, resultsVisibility, createdBy: actorId, groups: { connect: groups },
    } })
    const copies = new Map<string, string>()
    for (const { id, userId, displayName, isActive } of await tx.candidate.findMany({ where: { eventId }, select: { id: true, userId: true, displayName: true, isActive: true } })) {
      const candidate = await tx.candidate.create({ data: { eventId: event.id, userId, displayName, isActive } })
      copies.set(id, candidate.id)
    }
    for (const { id: originalId, eventId: originalEventId, candidates, ...data } of await tx.category.findMany({ where: { eventId }, include: { candidates: true } })) {
      void originalId; void originalEventId
      const category = await tx.category.create({ data: { ...data, eventId: event.id } })
      if (candidates.length) await tx.categoryCandidate.createMany({ data: candidates.map(row => ({ eventId: event.id, categoryId: category.id, candidateId: copies.get(row.candidateId)! })) })
    }
    await snapshot(tx, event.id)
    await audit(tx, actorId, 'EVENT_DUPLICATE', 'EVENT', event.id, { sourceId: eventId })
    return event
  }, { timeout: 20_000 })
}

export async function saveCategory(actorId: string, eventId: string, value: unknown, id?: string) {
  parse(uuid, eventId)
  if (id) parse(uuid, id)
  const { candidateIds, ...data } = parse(categoryInput, value, 'Periksa slug, urutan, dan batas pilihan: Tunggal 1, Pasangan 2, Jamak maksimal minimal 2.')
  return db.$transaction(async tx => {
    await eventLock(tx, eventId)
    if (candidateIds.length !== await tx.candidate.count({ where: { eventId, id: { in: candidateIds } } })) throw new AdminError('Kandidat harus berasal dari acara ini.')
    const category = id
      ? await tx.category.update({ where: { id_eventId: { id, eventId } }, data })
      : await tx.category.create({ data: { ...data, eventId } })
    await tx.categoryCandidate.deleteMany({ where: { eventId, categoryId: category.id } })
    if (candidateIds.length) await tx.categoryCandidate.createMany({ data: candidateIds.map(candidateId => ({ eventId, categoryId: category.id, candidateId })) })
    await audit(tx, actorId, id ? 'CATEGORY_UPDATE' : 'CATEGORY_CREATE', 'CATEGORY', category.id, { eventId })
    return category
  })
}

export async function deleteCategory(actorId: string, eventId: string, id: string) {
  parse(uuid, eventId); parse(uuid, id)
  await db.$transaction(async tx => {
    await eventLock(tx, eventId)
    await tx.category.delete({ where: { id_eventId: { id, eventId } } })
    await audit(tx, actorId, 'CATEGORY_DELETE', 'CATEGORY', id, { eventId })
  })
}

export async function saveCandidate(actorId: string, eventId: string, value: unknown, id?: string) {
  parse(uuid, eventId)
  if (id) parse(uuid, id)
  const { userId, displayName, ...data } = parse(candidateInput, value)
  return db.$transaction(async tx => {
    await eventLock(tx, eventId)
    const existing = id ? await tx.candidate.findUnique({ where: { id_eventId: { id, eventId } }, select: { userId: true, displayName: true } }) : null
    if (id && (!existing || existing.userId !== userId)) throw new AdminError('Anggota kandidat tidak dapat diganti.')
    const mustBeEligible = !id || data.isActive
    const user = await tx.user.findFirst({ where: {
      id: userId, role: 'VOTER', ...(mustBeEligible && { isActive: true, memberships: { some: { group: { events: { some: { id: eventId } } } } } }),
    }, select: { name: true } })
    if (!user) throw new AdminError('Kandidat harus anggota aktif dari kelompok acara. Tambahkan anggota ke kelompok acara atau nonaktifkan kandidat.')
    const fields = { ...data, displayName: displayName || existing?.displayName || user.name }
    const candidate = id
      ? await tx.candidate.update({ where: { id_eventId: { id, eventId } }, data: fields, omit: { photoUrl: true } })
      : await tx.candidate.create({ data: { ...fields, userId, eventId }, omit: { photoUrl: true } })
    await audit(tx, actorId, id ? 'CANDIDATE_UPDATE' : 'CANDIDATE_CREATE', 'CANDIDATE', candidate.id, { eventId })
    return candidate
  })
}

export async function deleteCandidate(actorId: string, eventId: string, id: string) {
  parse(uuid, eventId); parse(uuid, id)
  await db.$transaction(async tx => {
    await eventLock(tx, eventId)
    await tx.categoryCandidate.deleteMany({ where: { eventId, candidateId: id } })
    await tx.candidate.delete({ where: { id_eventId: { id, eventId } } })
    await audit(tx, actorId, 'CANDIDATE_DELETE', 'CANDIDATE', id, { eventId })
  })
}

function newPassword() { return randomBytes(18).toString('base64url') }

export async function saveMember(actorId: string, value: unknown, id?: string) {
  if (id) parse(uuid, id)
  const data = parse(memberInput, value)
  const password = id ? undefined : newPassword()
  const passwordHash = password ? await hash(password, 12) : undefined
  return db.$transaction(async tx => {
    const select = { id: true, nim: true, name: true } as const
    const member = id
      ? await tx.user.update({ where: { id, role: 'VOTER' }, data, select })
      : await tx.user.create({ data: { ...data, passwordHash: passwordHash! }, select })
    if (id && !data.isActive) await tx.session.deleteMany({ where: { userId: id } })
    await audit(tx, actorId, id ? 'MEMBER_UPDATE' : 'MEMBER_CREATE', 'MEMBER', member.id)
    return { ...member, password }
  })
}

export async function deleteMember(actorId: string, id: string) {
  parse(uuid, id)
  await db.$transaction(async tx => {
    const relations = await tx.user.findFirst({ where: { id, role: 'VOTER' }, select: { _count: { select: { participations: true, candidates: true, ballots: true, auditLogs: true } } } })
    if (!relations) throw new AdminError('Anggota tidak ditemukan.')
    if (Object.values(relations._count).some(Boolean)) throw new AdminError('Anggota tercatat dalam riwayat acara. Nonaktifkan akun tanpa menghapus riwayat.')
    await tx.user.delete({ where: { id, role: 'VOTER' } })
    await audit(tx, actorId, 'MEMBER_DELETE', 'MEMBER', id)
  })
}

export async function resetMemberPassword(actorId: string, id: string) {
  parse(uuid, id)
  const password = newPassword()
  const passwordHash = await hash(password, 12)
  return db.$transaction(async tx => {
    const member = await tx.user.update({ where: { id, role: 'VOTER' }, data: { passwordHash, mustChangePassword: true }, select: { nim: true } })
    await tx.session.deleteMany({ where: { userId: id } })
    await audit(tx, actorId, 'MEMBER_PASSWORD_RESET', 'MEMBER', id)
    return { ...member, password }
  })
}

export async function saveGroup(actorId: string, value: unknown, id?: string) {
  if (id) parse(uuid, id)
  const { userIds, ...data } = parse(groupInput, value)
  return db.$transaction(async tx => {
    if (userIds.length !== await tx.user.count({ where: { id: { in: userIds }, role: 'VOTER' } })) throw new AdminError('Kelompok hanya dapat berisi anggota pemilih.')
    const group = id ? await tx.group.update({ where: { id }, data }) : await tx.group.create({ data })
    await tx.groupMembership.deleteMany({ where: { groupId: group.id, userId: { notIn: userIds } } })
    if (userIds.length) await tx.groupMembership.createMany({ data: userIds.map(userId => ({ groupId: group.id, userId })), skipDuplicates: true })
    await audit(tx, actorId, id ? 'GROUP_UPDATE' : 'GROUP_CREATE', 'GROUP', group.id)
    return group
  })
}

export async function deleteGroup(actorId: string, id: string) {
  parse(uuid, id)
  await db.$transaction(async tx => {
    await tx.$queryRaw`SELECT id FROM "Group" WHERE id = ${id}::uuid FOR UPDATE`
    const group = await tx.group.findUnique({ where: { id }, select: { _count: { select: { participants: true, events: true } } } })
    if (!group) throw new AdminError('Kelompok tidak ditemukan.')
    if (group._count.events || group._count.participants) throw new AdminError('Kelompok masih digunakan acara. Lepas dari draf atau pertahankan untuk riwayat.')
    await tx.group.delete({ where: { id } })
    await audit(tx, actorId, 'GROUP_DELETE', 'GROUP', id)
  })
}

export async function previewMembers(raw: string, format: 'csv' | 'json'): Promise<ImportPreview> {
  const preview = parseMemberImport(raw, format)
  const existing = await db.user.findMany({ where: { nim: { in: preview.rows.map(row => row.nim) } }, select: { nim: true } })
  const taken = new Set(existing.map(row => row.nim))
  preview.rows = preview.rows.filter(row => {
    if (!taken.has(row.nim)) return true
    preview.errors.push(`Baris ${row.line}: NIM ${row.nim} sudah terdaftar dan dilewati.`)
    return false
  })
  return preview
}

export async function importMembers(actorId: string, raw: string, format: 'csv' | 'json', expectedNims: string[]) {
  const preview = await previewMembers(raw, format)
  if (!preview.rows.length) throw new AdminError('Tidak ada anggota valid untuk diimpor.')
  if (JSON.stringify(preview.rows.map(row => row.nim)) !== JSON.stringify(expectedNims)) throw new AdminError('Data berubah sejak pratinjau. Buat pratinjau baru.')
  const prepared: { row: Omit<ImportPreview['rows'][number], 'line'>; password: string; passwordHash: string }[] = []
  for (const { line, ...row } of preview.rows) {
    void line
    const password = newPassword()
    prepared.push({ row, password, passwordHash: await hash(password, 12) })
  }
  return db.$transaction(async tx => {
    await tx.user.createMany({ data: prepared.map(({ row, passwordHash }) => ({ ...row, passwordHash })) })
    await audit(tx, actorId, 'MEMBER_IMPORT', 'MEMBER', actorId, { count: prepared.length })
    return prepared.map(({ row, password }) => ({ nim: row.nim, password }))
  })
}
