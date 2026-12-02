export const eventStatuses = ['DRAFT', 'SCHEDULED', 'OPEN', 'CLOSED', 'PUBLISHED', 'ARCHIVED'] as const
export const selectionTypes = ['SINGLE', 'MULTIPLE', 'PAIR'] as const
export const transitions = {
  DRAFT: ['SCHEDULED', 'OPEN'],
  SCHEDULED: ['DRAFT', 'OPEN'],
  OPEN: ['CLOSED'],
  CLOSED: ['PUBLISHED', 'ARCHIVED'],
  PUBLISHED: ['ARCHIVED'],
  ARCHIVED: [],
} satisfies Record<(typeof eventStatuses)[number], readonly (typeof eventStatuses)[number][]>

export function validBounds(type: (typeof selectionTypes)[number], min: number, max: number) {
  if (!Number.isInteger(min) || !Number.isInteger(max) || min < 1 || max < min) return false
  if (type === 'SINGLE') return min === 1 && max === 1
  if (type === 'PAIR') return min === 2 && max === 2
  return max >= 2
}

export function canServeVoters(voterIds: string[], candidateIds: string[], min: number, allowSelfVote: boolean) {
  const candidates = new Set(candidateIds)
  return voterIds.every(id => candidates.size - Number(!allowSelfVote && candidates.has(id)) >= min)
}
