import type { Plan, WordDTO } from '#shared/types'

/** "1 word", "3 words", "2 leeches". */
export function pluralize(n: number, one: string, many = `${one}s`): string {
  return `${n} ${n === 1 ? one : many}`
}

/** How much of a deck has been tested at least once, 0 to 100. */
export function learnedPercent(plan: Plan): number {
  return plan.total ? (plan.learned / plan.total) * 100 : 0
}

/** "New" until first tested, then "Due" on its due day and after, otherwise "Learned". */
export function wordStatus(w: WordDTO): { label: string, variant: 'outline' | 'secondary' | 'default' } {
  if (w.isNew) return { label: 'New', variant: 'outline' }
  if (w.isDue) return { label: 'Due', variant: 'secondary' }
  return { label: 'Learned', variant: 'default' }
}

export function formatDate(ms: number | null | undefined): string {
  return ms ? new Date(ms).toLocaleDateString() : ''
}
