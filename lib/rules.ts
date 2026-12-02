import { z } from 'zod';
import { AppError } from './http';

export const uuid = z.uuid();
export const answerInput = z.object({ candidateIds: z.array(uuid).max(100), isAbstained: z.boolean() }).strict();
export type AnswerInput = z.infer<typeof answerInput>;

type Timing = { status: string; startsAt: Date | null; endsAt: Date | null };
export function isOpen(event: Timing, at = new Date()) {
  return event.status === 'OPEN' && (!event.startsAt || at >= event.startsAt) && !!event.endsAt && at < event.endsAt;
}

export function validateAnswer(input: AnswerInput, category: { minSelections: number; maxSelections: number; selectionType: 'SINGLE' | 'PAIR' | 'MULTIPLE' }, eligible: Set<string>, allowAbstain: boolean) {
  const ids = input.candidateIds;
  if (input.isAbstained) {
    if (!allowAbstain || ids.length) throw new AppError(400, 'Abstain tidak valid.');
    return [];
  }
  const min = category.selectionType === 'SINGLE' ? 1 : category.selectionType === 'PAIR' ? 2 : Math.max(1, category.minSelections);
  const max = category.selectionType === 'MULTIPLE' ? category.maxSelections : min;
  if (ids.length < min || ids.length > max || new Set(ids).size !== ids.length) {
    throw new AppError(400, 'Jumlah pilihan tidak sesuai atau kandidat dipilih dua kali.');
  }
  if (ids.some(id => !eligible.has(id))) throw new AppError(400, 'Terdapat kandidat yang tidak memenuhi syarat.');
  return [...ids].sort();
}

type Candidate = { id: string; displayName: string };
export function aggregate(type: 'SINGLE' | 'PAIR' | 'MULTIPLE', answers: { isAbstained: boolean; candidates: Candidate[] }[]) {
  const counts = new Map<string, { names: string[]; votes: number }>();
  let validAnswers = 0, abstentions = 0;
  for (const answer of answers) {
    if (answer.isAbstained) { abstentions++; continue; }
    if (!answer.candidates.length || type === 'PAIR' && answer.candidates.length !== 2 || type === 'SINGLE' && answer.candidates.length !== 1) continue;
    validAnswers++;
    const sets = type === 'PAIR' ? [[...answer.candidates].sort((a, b) => a.id.localeCompare(b.id))] : answer.candidates.map(c => [c]);
    for (const candidates of sets) {
      const key = candidates.map(c => c.id).join(':');
      const row = counts.get(key);
      if (row) row.votes++;
      else counts.set(key, { names: candidates.map(c => c.displayName), votes: 1 });
    }
  }
  let lastVotes = 0, rank = 0;
  const ranking = [...counts.values()].sort((a, b) => b.votes - a.votes || a.names.join(' / ').localeCompare(b.names.join(' / '), 'id')).map((row, index) => {
    if (row.votes !== lastVotes) { lastVotes = row.votes; rank = index + 1; }
    return { ...row, rank, percentage: row.votes / validAnswers * 100 };
  });
  const status = !ranking.length ? 'NO_VOTES' : ranking[1]?.rank === 1 ? 'TIE' : 'WINNER';
  return { validAnswers, abstentions, ranking, status } as const;
}
