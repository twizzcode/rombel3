import { db } from './db';
import { AppError } from './http';
import { aggregate, uuid } from './rules';
import { eventOrder } from './voting';

export async function getResults(eventId: string, isAdmin: boolean) {
  uuid.parse(eventId);
  return db.$transaction(async tx => {
    await tx.$queryRaw`SELECT id FROM "Event" WHERE id = ${eventId}::uuid FOR SHARE`;
    const event = await tx.event.findUnique({ where: { id: eventId }, select: { status: true, resultsVisibility: true, categories: { orderBy: [...eventOrder] } } });
    if (!event || !isAdmin && event.status !== 'PUBLISHED') throw new AppError(404, 'Hasil belum dipublikasikan.');
    if (isAdmin && !['CLOSED', 'PUBLISHED', 'ARCHIVED'].includes(event.status)) throw new AppError(409, 'Hasil tersedia setelah voting ditutup.');
    const [totalParticipants, totalBallots, answers] = await Promise.all([
      tx.eventParticipant.count({ where: { eventId, isEligible: true } }),
      tx.ballot.count({ where: { eventId, status: 'SUBMITTED' } }),
      tx.ballotAnswer.findMany({ where: { eventId, ballot: { status: 'SUBMITTED' } }, select: { categoryId: true, isAbstained: true, selections: { select: { eligibility: { select: { candidate: { select: { id: true, displayName: true } } } } } } } }),
    ]);
    const answerMap = Map.groupBy(answers, item => item.categoryId);
    const categories = event.categories.map(category => {
      const result = aggregate(category.selectionType, (answerMap.get(category.id) ?? []).map(answer => ({ isAbstained: answer.isAbstained, candidates: answer.selections.map(selection => selection.eligibility.candidate) })));
      return { id: category.id, name: category.name, icon: category.icon, ...result, ranking: isAdmin || event.resultsVisibility === 'FULL' ? result.ranking : result.ranking.filter(row => row.rank === 1) };
    });
    return { totalParticipants, totalBallots, participationRate: totalParticipants ? totalBallots / totalParticipants * 100 : 0, categories };
  });
}

function csvCell(cell: string | number) {
  const text = String(cell);
  return `"${(/^[\s\uFEFF]*[=+\-@]|^[\t\r\n]/.test(text) ? `'${text}` : text).replaceAll('"', '""')}"`;
}

export async function exportResults(eventId: string) {
  const result = await getResults(eventId, true);
  const rows: (string | number)[][] = [['Kategori', 'Status', 'Peringkat', 'Kandidat', 'Suara', 'Persentase', 'Jawaban valid', 'Abstain', 'Peserta eligible', 'Ballot final', 'Partisipasi (%)']];
  for (const category of result.categories) {
    for (const row of category.ranking.length ? category.ranking : [{ rank: '', names: [], votes: 0, percentage: 0 }]) {
      rows.push([category.name, category.status, row.rank, row.names.join(' / '), row.votes, row.percentage.toFixed(2), category.validAnswers, category.abstentions, result.totalParticipants, result.totalBallots, result.participationRate.toFixed(2)]);
    }
  }
  return '\uFEFF' + rows.map(row => row.map(csvCell).join(',')).join('\r\n');
}
