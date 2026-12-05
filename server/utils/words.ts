import { eq } from 'drizzle-orm'

type DeckRow = typeof tables.decks.$inferSelect

export interface WordEntry {
  term: string
  translation?: string
  note?: string
}

export interface AddWordsResult {
  added: number
  duplicates: number
  skipped: string[]
  aiError?: string
}

/**
 * Add words to a deck. Entries without a translation (or all of them, with `enrich`)
 * are completed by the AI; an AI failure never blocks words that already have a translation.
 */
export async function addWords(deck: DeckRow, entries: WordEntry[], opts: { enrich: boolean }): Promise<AddWordsResult> {
  const db = useDB()
  const existing = new Set(
    (await db.select({ term: tables.words.term }).from(tables.words).where(eq(tables.words.deckId, deck.id)))
      .map(r => r.term.toLowerCase()),
  )
  const seen = new Set<string>()
  const fresh = entries.filter((e) => {
    const key = e.term.toLowerCase()
    if (existing.has(key) || seen.has(key)) return false
    seen.add(key)
    return true
  })
  const duplicates = entries.length - fresh.length

  const known = [...existing]
  const generated = new Map<string, Generated>()
  let aiError: string | undefined
  const toEnrich = opts.enrich ? fresh : fresh.filter(w => !w.translation)
  if (toEnrich.length) {
    try {
      for (let i = 0; i < toEnrich.length; i += 12) {
        const res = await enrichWords({
          target: languageLabel(deck.targetLang),
          native: languageLabel(deck.nativeLang),
          words: toEnrich.slice(i, i + 12),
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
      note: w.note || g?.note || null,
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
}
