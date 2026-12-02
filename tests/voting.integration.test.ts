import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { db } from '../lib/db';
import { getBallot, getVoterEvent, listCandidates, saveAnswer, submitBallot } from '../lib/voting';
import { exportResults, getResults } from '../lib/results';

const suffix = randomUUID();
const users: string[] = [], events: string[] = [];
let eventId: string, otherId: string, categoryId: string, voter: string, second: string, own: string, a: string, b: string, c: string, outsider: string;
const choose = (...candidateIds: string[]) => ({ candidateIds, isAbstained: false });
const isStatus = (status: number) => ({ status });

// Explicit opt-in: only use a disposable database.
describe.skipIf(process.env.VOTIFY_TEST_DB !== '1')('voting PostgreSQL', () => {
  beforeAll(async () => {
    const admin = await db.user.create({ data: { name: 'Admin test', adminUsername: `test-${suffix}`, role: 'ADMIN', passwordHash: 'not-a-login', mustChangePassword: false } });
    users.push(admin.id);
    for (const [index, name] of ['Voter', 'Voter 2', 'A', 'B', 'C'].entries()) {
      const user = await db.user.create({ data: { name, nim: `${suffix}-${index}`, passwordHash: 'not-a-login', mustChangePassword: false } });
      users.push(user.id);
    }
    [, voter, second] = users;
    for (const prefix of ['test', 'other']) {
      const event = await db.event.create({ data: { title: prefix, slug: `${prefix}-${suffix}`, description: 'Test', createdBy: admin.id, status: 'OPEN', endsAt: new Date(Date.now() + 300000), resultsVisibility: 'WINNERS' } });
      events.push(event.id);
    }
    [eventId, otherId] = events;
    await db.eventParticipant.createMany({ data: [voter, second].map(userId => ({ eventId, userId })) });
    const category = await db.category.create({ data: { eventId, name: 'Pair', slug: 'pair', description: '', icon: '', minSelections: 2, maxSelections: 2, selectionType: 'PAIR', sortOrder: 0 } });
    categoryId = category.id;
    [own, a, b, c] = await Promise.all([users[1], ...users.slice(3)].map(async userId => {
      const candidate = await db.candidate.create({ data: { eventId, userId, displayName: (await db.user.findUniqueOrThrow({ where: { id: userId } })).name } });
      return candidate.id;
    }));
    outsider = (await db.candidate.create({ data: { eventId: otherId, userId: users[3], displayName: 'Other' } })).id;
    await db.categoryCandidate.createMany({ data: [own, a, b, c].map(candidateId => ({ eventId, categoryId, candidateId })) });
  }, 20000);

  afterAll(async () => {
    if (events.length) await db.$transaction([
      db.voteSelection.deleteMany({ where: { eventId: { in: events } } }), db.ballotAnswer.deleteMany({ where: { eventId: { in: events } } }),
      db.ballot.deleteMany({ where: { eventId: { in: events } } }), db.category.deleteMany({ where: { eventId: { in: events } } }),
      db.candidate.deleteMany({ where: { eventId: { in: events } } }), db.eventParticipant.deleteMany({ where: { eventId: { in: events } } }), db.event.deleteMany({ where: { id: { in: events } } }),
      db.user.deleteMany({ where: { id: { in: users } } }),
    ]);
    await db.$disconnect();
  });

  it('membatasi event, kategori, kandidat dan akses hasil', async () => {
    await expect(getVoterEvent(voter, otherId, true)).rejects.toMatchObject(isStatus(404));
    await expect(getResults(eventId, { role: 'ADMIN' })).resolves.toMatchObject({ totalBallots: 0 });
    await expect(getResults(eventId, { role: 'VOTER', id: voter })).rejects.toMatchObject(isStatus(404));
    await expect(getResults(eventId, { role: 'VOTER', id: users[3] })).rejects.toMatchObject(isStatus(404));
    await expect(submitBallot(eventId, voter)).rejects.toMatchObject(isStatus(400));
    await expect(saveAnswer(eventId, categoryId, voter, choose(own, a))).rejects.toMatchObject(isStatus(400));
    await expect(saveAnswer(eventId, categoryId, voter, choose(a, outsider))).rejects.toMatchObject(isStatus(400));
    await expect(db.categoryCandidate.create({ data: { eventId, categoryId, candidateId: outsider } })).rejects.toMatchObject({ code: 'P2003' });
    expect((await listCandidates(eventId, categoryId, voter)).map(item => item.displayName)).toEqual(['A', 'B', 'C']);
  });

  it('menyimpan draft, menolak review lama, dan menyerialisasi submit paralel', async () => {
    await saveAnswer(eventId, categoryId, voter, choose(c, b));
    const reviewed = await getBallot(eventId, voter);
    expect(reviewed?.status).toBe('DRAFT');
    expect(reviewed?.answers[0].selections.map(item => item.candidateId).sort()).toEqual([b, c].sort());
    await saveAnswer(eventId, categoryId, voter, choose(b, a));
    await expect(submitBallot(eventId, voter, reviewed?.updatedAt.toISOString())).rejects.toMatchObject(isStatus(409));
    const revision = (await getBallot(eventId, voter))?.updatedAt.toISOString();
    const receipts = await Promise.all(Array.from({ length: 6 }, () => submitBallot(eventId, voter, revision)));
    expect(new Set(receipts.map(result => result.id)).size).toBe(1);
    expect(await db.ballot.count({ where: { eventId, status: 'SUBMITTED' } })).toBe(1);
    await expect(saveAnswer(eventId, categoryId, voter, choose(a, c))).rejects.toMatchObject(isStatus(409));
    await saveAnswer(eventId, categoryId, second, choose(a, b));
    await expect(getResults(eventId, { role: 'VOTER', id: voter })).resolves.toMatchObject({ totalBallots: 1, categories: [{ ranking: [{ votes: 1, names: expect.arrayContaining(['A', 'B']) }] }] });
    await expect(getResults(eventId, { role: 'VOTER', id: second })).rejects.toMatchObject(isStatus(404));
  });

  it('menolak submission lewat batas, mengabaikan draft, dan mengekspor hasil', async () => {
    await db.event.update({ where: { id: eventId }, data: { endsAt: new Date(Date.now() - 1000) } });
    await expect(submitBallot(eventId, second)).rejects.toMatchObject(isStatus(409));
    await db.event.update({ where: { id: eventId }, data: { status: 'CLOSED' } });
    const result = await getResults(eventId, { role: 'ADMIN' });
    expect(result).toMatchObject({ totalParticipants: 2, totalBallots: 1, participationRate: 50 });
    expect(result.categories[0].ranking).toMatchObject([{ votes: 1, percentage: 100, rank: 1 }]);
    expect(await exportResults(eventId)).toContain('"WINNER","1"');
    await db.event.update({ where: { id: eventId }, data: { status: 'PUBLISHED' } });
    expect(await getResults(eventId, { role: 'VOTER', id: second })).toEqual(result);
  });
});
