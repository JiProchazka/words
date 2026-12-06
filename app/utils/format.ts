import type { Plan } from '#shared/types'

/** "1 word", "3 words", "2 leeches". */
export function pluralize(n: number, one: string, many = `${one}s`): string {
  return `${n} ${n === 1 ? one : many}`
}

/** How much of a deck has been tested at least once, 0 to 100. */
export function learnedPercent(plan: Plan): number {
  return plan.total ? (plan.learned / plan.total) * 100 : 0
}

export function formatDate(ms: number | null | undefined): string {
  return ms ? new Date(ms).toLocaleDateString() : ''
}
