import { eq } from 'drizzle-orm'
import { z } from 'zod'

const Body = z.object({
  text: z.string().min(1),
  /** Ask Claude for notes and example sentences for every word. */
  enrich: z.boolean().default(false),
})

/** "term ; translation", "term - translation", "term = translation" or a tab; a lone word has no translation yet. */
function parseLines(text: string) {
  const seen = new Set<string>()
  const out: { term: string, translation?: string }[] = []
  for (const line of text.split(/\r?\n/)) {
    const l = line.trim()
    if (!l) continue
    const parts = l.split(/\t|;|\s[-–—]\s|\s?=\s?/).map(p => p.trim()).filter(Boolean)
    const term = parts[0]!
    if (seen.has(term.toLowerCase())) continue
    seen.add(term.toLowerCase())
    out.push({ term, translation: parts.length > 1 ? parts.slice(1).join(' / ') : undefined })
  }
  return out
}

export default defineEventHandler(async (event) => {
  const deck = await getDeckOr404(paramId(event))
  const body = await readValidatedBody(event, Body.parse)
  const db = useDB()

  const existing = new Set(
    (await db.select({ term: tables.words.term }).from(tables.words).where(eq(tables.words.deckId, deck.id)))
      .map(r => r.term.toLowerCase()),
  )
  const parsed = parseLines(body.text)
  const fresh = parsed.filter(p => !existing.has(p.term.toLowerCase()))
  const duplicates = parsed.length - fresh.length

  const known = (await db.select({ term: tables.words.term }).from(tables.words)
    .where(eq(tables.words.deckId, deck.id))).map(r => r.term)

  const generated = new Map<string, Generated>()
  let aiError: string | undefined
  const toEnrich = body.enrich ? fresh : fresh.filter(w => !w.translation)
  if (toEnrich.length) {
    try {
      for (let i = 0; i < toEnrich.length; i += 12) {
        const chunk = toEnrich.slice(i, i + 12)
        const res = await enrichWords({
          target: languageLabel(deck.targetLang),
          native: languageLabel(deck.nativeLang),
          words: chunk,
          known,
          sentenceCount: 2,
        })
        for (const g of res) generated.set(g.term.toLowerCase(), g)
      }
    }
    catch (e) {
      aiError = (e as { statusMessage?: string }).statusMessage ?? (e as Error).message
    }
  }

  const skipped: string[] = []
  let added = 0
  for (const w of fresh) {
    const g = generated.get(w.term.toLowerCase())
    const translation = w.translation ?? g?.translation
    if (!translation) {
      skipped.push(w.term)
      continue
    }
    const [row] = await db.insert(tables.words).values({
      deckId: deck.id,
      term: w.term,
      translation,
      note: g?.note || null,
    }).returning()
    added++
    for (const s of g?.sentences ?? []) {
      if (!s.text || !s.gap || !s.text.toLowerCase().includes(s.gap.toLowerCase())) continue
      await db.insert(tables.sentences).values({
        wordId: row!.id, text: s.text, gap: s.gap, translation: s.translation ?? null, source: 'ai',
      })
    }
  }
  return { added, duplicates, skipped, aiError }
})
