/**
 * Split a user-written sentence into plain text plus the gap form.
 * The form can be marked with {{double braces}}; otherwise the word itself is searched.
 */
export function parseSentence(raw: string, term: string): { text: string, gap: string } {
  const marked = raw.match(/\{\{(.+?)\}\}/)
  if (marked) {
    return { text: raw.replace(/\{\{(.+?)\}\}/, '$1').trim(), gap: marked[1]!.trim() }
  }
  const idx = raw.toLowerCase().indexOf(term.toLowerCase())
  if (idx < 0) {
    throw createError({ statusCode: 400, statusMessage: `The sentence must contain "${term}", or mark the form you used with {{ }}.` })
  }
  return { text: raw.trim(), gap: raw.slice(idx, idx + term.length) }
}
