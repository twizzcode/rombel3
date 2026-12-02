import { describe, expect, it } from 'vitest';
import { aggregate, isOpen, validateAnswer } from '../lib/rules';

const a = { id: 'a', displayName: 'A' }, b = { id: 'b', displayName: 'B' }, c = { id: 'c', displayName: 'C' };
const eligible = new Set(['a', 'b']);
const pair = { selectionType: 'PAIR', minSelections: 2, maxSelections: 2 } as const;
const single = { selectionType: 'SINGLE', minSelections: 1, maxSelections: 1 } as const;
const choice = (...candidateIds: string[]) => ({ candidateIds, isAbstained: false });
const vote = (...candidates: typeof a[]) => ({ candidates, isAbstained: false });

describe('aturan ballot', () => {
  it('mengurutkan pasangan dan menolak duplikat, jumlah salah, atau kandidat tidak eligible', () => {
    expect(validateAnswer(choice('b', 'a'), pair, eligible, false)).toEqual(['a', 'b']);
    for (const input of [choice('a', 'a'), choice('a'), choice('a', 'b', 'c'), choice('a', 'c')]) expect(() => validateAnswer(input, pair, eligible, false)).toThrow();
    expect(() => validateAnswer(choice('a', 'b'), single, eligible, false)).toThrow();
  });
  it('menerima satu atau beberapa nama untuk kategori MULTIPLE', () => {
    const multiple = { selectionType: 'MULTIPLE', minSelections: 1, maxSelections: 2 } as const;
    expect(validateAnswer(choice('a'), multiple, eligible, false)).toEqual(['a']);
    expect(validateAnswer(choice('b', 'a'), multiple, eligible, false)).toEqual(['a', 'b']);
    expect(() => validateAnswer(choice(), multiple, eligible, false)).toThrow();
    expect(() => validateAnswer(choice('a', 'b', 'c'), multiple, new Set(['a', 'b', 'c']), false)).toThrow();
  });
  it('menerima abstain hanya jika diizinkan dan kosong', () => {
    expect(validateAnswer({ candidateIds: [], isAbstained: true }, pair, eligible, true)).toEqual([]);
    expect(() => validateAnswer({ candidateIds: [], isAbstained: true }, pair, eligible, false)).toThrow();
    expect(() => validateAnswer({ candidateIds: ['a'], isAbstained: true }, pair, eligible, true)).toThrow();
  });
  it('memperlakukan waktu penutupan sebagai batas eksklusif', () => {
    const event = { status: 'OPEN', startsAt: new Date(1000), endsAt: new Date(2000) };
    expect([999, 1000, 1999, 2000].map(time => isOpen(event, new Date(time)))).toEqual([false, true, true, false]);
    expect(isOpen({ ...event, status: 'CLOSED' }, new Date(1500))).toBe(false);
  });
});

describe('agregasi', () => {
  it('menggabungkan A–B dan B–A, memisahkan abstain, menampilkan seri', () => {
    const result = aggregate('PAIR', [vote(a, b), vote(b, a), vote(a, c), vote(c, a), { candidates: [], isAbstained: true }]);
    expect(result).toEqual({ validAnswers: 4, abstentions: 1, status: 'TIE', ranking: [{ names: ['A', 'B'], votes: 2, percentage: 50, rank: 1 }, { names: ['A', 'C'], votes: 2, percentage: 50, rank: 1 }] });
  });
  it('membagi suara MULTIPLE dengan jawaban valid, bukan total pilihan', () => {
    const result = aggregate('MULTIPLE', [vote(a, b), vote(a, c)]);
    expect(result.ranking.map(row => [row.percentage, row.rank])).toEqual([[100, 1], [50, 2], [50, 2]]);
  });
});
