/** CEFR levels, lowest first. */
export const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'] as const
export type Level = typeof LEVELS[number]
export const DEFAULT_LEVEL: Level = 'A1'

/** A level read from storage: anything that is not a known level counts as the default. */
export function toLevel(value: string | null | undefined): Level {
  return LEVELS.find(l => l === value) ?? DEFAULT_LEVEL
}
