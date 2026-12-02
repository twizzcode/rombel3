import { db } from './db';
import { AppError } from './http';
import { answerInput, isOpen, uuid, validateAnswer } from './rules';
import type { Prisma } from '@/generated/prisma/client';

export { isOpen };
const unavailable = () => new AppError(404, 'Event atau kategori tidak ditemukan.');
const visible = ['SCHEDULED', 'OPEN', 'CLOSED', 'PUBLISHED'] as const;
export const eventOrder = [{ sortOrder: 'asc' }, { name: 'asc' }] as const;

export function listVoterEvents(userId: string) {
  return db.event.findMany({ where: { status: { in: [...visible] }, participants: { some: { userId, isEligible: true } } },
    include: { _count: { select: { categories: true } }, ballots: { where: { voterId: userId }, select: { status: true, submittedAt: true, _count: { select: { answers: true } } } } },
    orderBy: { createdAt: 'desc' } });
}

export async function getVoterEvent(userId: string, value: string, byId = false) {
  const key = byId ? { id: uuid.parse(value) } : { slug: value };
  const event = await db.event.findFirst({ where: { ...key, status: { in: [...visible] }, participants: { some: { userId, isEligible: true } } }, include: { categories: { orderBy: [...eventOrder] } } });
  if (!event) throw unavailable();
  return event;
}

const ballotInclude = { answers: { include: { selections: { include: { eligibility: { select: { candidate: { select: { id: true, displayName: true } } } } } } } } } as const;
export function getBallot(eventId: string, userId: string) {
  return db.ballot.findUnique({ where: { eventId_voterId: { eventId, voterId: userId } }, include: ballotInclude });
}

export async function listCandidates(eventId: string, categoryId: string, userId: string) {
  const event = await getVoterEvent(userId, eventId, true);
  if (!event.categories.some(category => category.id === categoryId)) throw unavailable();
  const rows = await db.candidate.findMany({ where: { eventId, isActive: true, ...(!event.allowSelfVote && { userId: { not: userId } }), categories: { some: { categoryId } } },
    select: { id: true, displayName: true } });
  return rows.sort((a, b) => a.displayName.localeCompare(b.displayName, 'id') || a.id.localeCompare(b.id));
}

async function lockEventAndVoter(tx: Prisma.TransactionClient, eventId: string, userId: string) {
  await tx.$queryRaw`SELECT id FROM "Event" WHERE id = ${eventId}::uuid FOR SHARE`;
  const [voter] = await tx.$queryRaw<{ id: string }[]>`SELECT id FROM "User" WHERE id = ${userId}::uuid AND "isActive" AND NOT "mustChangePassword" AND role = 'VOTER' FOR UPDATE`;
  if (!voter) throw new AppError(403, 'Akses ditolak.');
  const event = await tx.event.findFirst({ where: { id: eventId, status: { in: [...visible] }, participants: { some: { userId, isEligible: true } } }, include: { categories: { orderBy: [...eventOrder] } } });
  if (!event) throw unavailable();
  return event;
}

type LockedEvent = Awaited<ReturnType<typeof lockEventAndVoter>>;
async function openTime(tx: Prisma.TransactionClient, event: LockedEvent) {
  const [{ now }] = await tx.$queryRaw<{ now: Date }[]>`SELECT clock_timestamp() AS now`;
  if (!isOpen(event, now)) throw new AppError(409, 'Voting tidak sedang dibuka.');
  return now;
}

async function eligibleByCategory(tx: Prisma.TransactionClient, event: LockedEvent, userId: string, categoryId?: string) {
  const rows = await tx.categoryCandidate.findMany({ where: { eventId: event.id, categoryId, candidate: { isActive: true, ...(!event.allowSelfVote && { userId: { not: userId } }) } }, select: { categoryId: true, candidateId: true } });
  const map = new Map<string, Set<string>>();
  for (const row of rows) {
    if (!map.has(row.categoryId)) map.set(row.categoryId, new Set());
    map.get(row.categoryId)!.add(row.candidateId);
  }
  return map;
}

export async function saveAnswer(eventId: string, categoryId: string, userId: string, input: unknown) {
  uuid.parse(eventId); uuid.parse(categoryId); uuid.parse(userId);
  const answer = answerInput.parse(input);
  return db.$transaction(async tx => {
    const event = await lockEventAndVoter(tx, eventId, userId);
    await openTime(tx, event);
    const category = event.categories.find(item => item.id === categoryId);
    if (!category) throw unavailable();
    const candidateIds = validateAnswer(answer, category, (await eligibleByCategory(tx, event, userId, categoryId)).get(categoryId) ?? new Set(), event.allowAbstain);
    const where = { eventId_voterId: { eventId, voterId: userId } };
    const existing = await tx.ballot.findUnique({ where });
    if (existing?.status === 'SUBMITTED') throw new AppError(409, 'Ballot sudah dikirim dan tidak dapat diubah.');
    const now = await openTime(tx, event);
    const ballot = await tx.ballot.upsert({ where, create: { eventId, voterId: userId, updatedAt: now }, update: { updatedAt: new Date(Math.max(now.getTime(), (existing?.updatedAt.getTime() ?? 0) + 1)) } });
    const data = { isAbstained: answer.isAbstained };
    const saved = await tx.ballotAnswer.upsert({ where: { ballotId_categoryId: { ballotId: ballot.id, categoryId } }, create: { ...data, ballotId: ballot.id, categoryId, eventId }, update: data });
    await tx.voteSelection.deleteMany({ where: { answerId: saved.id } });
    await tx.voteSelection.createMany({ data: candidateIds.map(candidateId => ({ eventId, categoryId, answerId: saved.id, candidateId })) });
    await openTime(tx, event);
    return { id: saved.id };
  });
}

export async function submitBallot(eventId: string, userId: string, reviewedAt?: string) {
  uuid.parse(eventId); uuid.parse(userId);
  return db.$transaction(async tx => {
    const event = await lockEventAndVoter(tx, eventId, userId);
    const where = { eventId_voterId: { eventId, voterId: userId } };
    const ballot = await tx.ballot.findUnique({ where, include: { answers: { include: { selections: { select: { candidateId: true } } } } } });
    if (ballot?.status === 'SUBMITTED') return { id: ballot.id, submittedAt: ballot.submittedAt! };
    await openTime(tx, event);
    if (reviewedAt !== undefined && (ballot?.updatedAt.toISOString() ?? '') !== reviewedAt) throw new AppError(409, 'Draft berubah di perangkat lain. Tinjau ulang pilihanmu.');
    const eligible = await eligibleByCategory(tx, event, userId);
    for (const category of event.categories) {
      const answer = ballot?.answers.find(item => item.categoryId === category.id);
      if (!answer) {
        if (category.isRequired) throw new AppError(400, `Lengkapi kategori ${category.name}.`);
        continue;
      }
      validateAnswer({ isAbstained: answer.isAbstained, candidateIds: answer.selections.map(item => item.candidateId) }, category, eligible.get(category.id) ?? new Set(), event.allowAbstain);
    }
    const submittedAt = await openTime(tx, event);
    return tx.ballot.upsert({ where, create: { eventId, voterId: userId, status: 'SUBMITTED', submittedAt }, update: { status: 'SUBMITTED', submittedAt }, select: { id: true, submittedAt: true } });
  });
}
