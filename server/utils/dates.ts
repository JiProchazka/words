export function localDay(d = new Date()): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export function startOfLocalDay(d = new Date()): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate())
}

/** Whole days from today (local) to a YYYY-MM-DD date; negative if in the past. */
export function daysUntil(day: string, from = new Date()): number {
  const [y, m, d] = day.split('-').map(Number)
  const target = new Date(y!, (m ?? 1) - 1, d ?? 1)
  return Math.round((target.getTime() - startOfLocalDay(from).getTime()) / 86_400_000)
}
