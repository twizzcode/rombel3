import { db } from './db';
import { AppError } from './http';
import { aggregate, uuid } from './rules';
import { eventOrder, isOpen } from './voting';

export async function getResults(eventId: string, viewer: { role: 'ADMIN' } | { role: 'VOTER'; id: string }) {
  const isAdmin = viewer.role === 'ADMIN';
  uuid.parse(eventId);
  return db.$transaction(async tx => {
    const event = await tx.event.findUnique({ where: { id: eventId }, select: { status: true, startsAt: true, endsAt: true, resultsVisibility: true, categories: { orderBy: [...eventOrder] } } });
    if (!event) throw new AppError(404, 'Event tidak ditemukan.');
    if (!isAdmin) {
      const participant = await tx.eventParticipant.findUnique({ where: { eventId_userId: { eventId, userId: viewer.id }, isEligible: true }, select: { id: true } });
      if (!participant || !['OPEN', 'CLOSED', 'PUBLISHED'].includes(event.status)) throw new AppError(404, 'Rekap suara belum tersedia.');
      if (event.status !== 'PUBLISHED' && !await tx.ballot.count({ where: { eventId, voterId: viewer.id, status: 'SUBMITTED' } })) throw new AppError(404, 'Kirim suara final sebelum melihat rekap.');
    } else if (!['OPEN', 'CLOSED', 'PUBLISHED', 'ARCHIVED'].includes(event.status)) {
      throw new AppError(409, 'Rekap tersedia setelah voting dibuka.');
    }
    const [totalParticipants, ballots] = await Promise.all([
      tx.eventParticipant.count({ where: { eventId, isEligible: true } }),
      tx.ballot.findMany({ where: { eventId, status: 'SUBMITTED' }, select: { answers: { select: { categoryId: true, isAbstained: true, selections: { select: { eligibility: { select: { candidate: { select: { id: true, displayName: true } } } } } } } } } }),
    ]);
    const totalBallots = ballots.length;
    const answerMap = Map.groupBy(ballots.flatMap(ballot => ballot.answers), item => item.categoryId);
    const fullRanking = isAdmin || isOpen(event) || event.resultsVisibility === 'FULL';
    const categories = event.categories.map(category => {
      const result = aggregate(category.selectionType, (answerMap.get(category.id) ?? []).map(answer => ({ isAbstained: answer.isAbstained, candidates: answer.selections.map(selection => selection.eligibility.candidate) })));
      return { id: category.id, name: category.name, icon: category.icon, ...result, ranking: fullRanking ? result.ranking : result.ranking.filter(row => row.rank === 1) };
    });
    return { totalParticipants, totalBallots, participationRate: totalParticipants ? totalBallots / totalParticipants * 100 : 0, categories };
  }, { isolationLevel: 'RepeatableRead' });
}

function csvCell(cell: string | number) {
  const text = String(cell);
  return `"${(/^[\s\uFEFF]*[=+\-@]|^[\t\r\n]/.test(text) ? `'${text}` : text).replaceAll('"', '""')}"`;
}

export async function exportResults(eventId: string) {
  const result = await getResults(eventId, { role: 'ADMIN' });
  const rows: (string | number)[][] = [['Kategori', 'Status', 'Peringkat', 'Kandidat', 'Suara', 'Persentase', 'Jawaban valid', 'Abstain', 'Peserta eligible', 'Ballot final', 'Partisipasi (%)']];
  for (const category of result.categories) {
    for (const row of category.ranking.length ? category.ranking : [{ rank: '', names: [], votes: 0, percentage: 0 }]) {
      rows.push([category.name, category.status, row.rank, row.names.join(' / '), row.votes, row.percentage.toFixed(2), category.validAnswers, category.abstentions, result.totalParticipants, result.totalBallots, result.participationRate.toFixed(2)]);
    }
  }
  return '\uFEFF' + rows.map(row => row.map(csvCell).join(',')).join('\r\n');
}
