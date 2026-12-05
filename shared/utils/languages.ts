export const LANGUAGES = [
  { code: 'sl-SI', label: 'Slovenian' },
  { code: 'cs-CZ', label: 'Czech' },
] as const

/** Decks are always Slovenian learned from Czech. */
export const TARGET_LANG = 'sl-SI'
export const NATIVE_LANG = 'cs-CZ'

export function languageLabel(code: string): string {
  return LANGUAGES.find(l => l.code === code)?.label ?? code
}
