export const LANGUAGES = [
  { code: 'en-US', label: 'English' },
  { code: 'it-IT', label: 'Italian' },
  { code: 'sl-SI', label: 'Slovenian' },
  { code: 'es-ES', label: 'Spanish' },
  { code: 'cs-CZ', label: 'Czech' },
] as const

/** Languages a deck can teach. Czech is the learner's own language. */
export const LEARNABLE_LANGUAGES = LANGUAGES.filter(l => l.code !== 'cs-CZ')

/** Default for new decks: Slovenian learned from Czech. */
export const TARGET_LANG = 'sl-SI'
export const NATIVE_LANG = 'cs-CZ'

export function languageLabel(code: string): string {
  return LANGUAGES.find(l => l.code === code)?.label ?? code
}

/** CEFR levels, lowest first. */
export const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'] as const
export type Level = typeof LEVELS[number]
export const DEFAULT_LEVEL: Level = 'A1'
