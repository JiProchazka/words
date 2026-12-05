/** Lowercase, trim, collapse spaces, strip punctuation at the ends. */
export function normalizeAnswer(s: string): string {
  return s
    .normalize('NFC')
    .toLowerCase()
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/^[\p{P}\s]+|[\p{P}\s]+$/gu, '')
}

export function stripDiacritics(s: string): string {
  return s.normalize('NFD').replace(/\p{M}/gu, '').normalize('NFC')
}

export type AnswerCheck = 'exact' | 'accent' | 'wrong'

/**
 * Compare a typed answer with the expected term. `expected` may list
 * alternatives separated by "/" or ";".
 */
export function checkTyped(input: string, expected: string): AnswerCheck {
  const given = normalizeAnswer(input)
  if (!given) return 'wrong'
  const options = expected.split(/[/;]/).map(normalizeAnswer).filter(Boolean)
  if (options.includes(given)) return 'exact'
  const plain = stripDiacritics(given)
  if (options.some(o => stripDiacritics(o) === plain)) return 'accent'
  return 'wrong'
}

export function levenshtein(a: string, b: string): number {
  if (a === b) return 0
  const prev = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    let last = prev[0]!
    prev[0] = i
    for (let j = 1; j <= b.length; j++) {
      const tmp = prev[j]!
      prev[j] = Math.min(prev[j]! + 1, prev[j - 1]! + 1, last + (a[i - 1] === b[j - 1] ? 0 : 1))
      last = tmp
    }
  }
  return prev[b.length]!
}
