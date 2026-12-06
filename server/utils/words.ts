import { and, asc, eq, inArray } from 'drizzle-orm'
import type { WordDTO } from '#shared/types'

type WordChanges = Partial<Pick<typeof tables.words.$inferInsert, 'term' | 'translation' | 'note' | 'mnemonic' | 'contrast' | 'failures' | 'leech'>>

/** How many words one request may add, and how many go to the AI in one prompt. */
export const MAX_WORDS_PER_REQUEST = 500
const ENRICH_BATCH = 12

const notFound = () => createError({ statusCode: 404, statusMessage: 'Word not found' })

/**
 * Words are owned through their deck. This condition scopes a statement on `words` to one user's
 * word, so a write can never touch another user's row, whatever the caller checked before.
 */
function owned(userId: string, id: number) {
  const userDecks = useDB().select({ id: tables.decks.id }).from(tables.decks).where(eq(tables.decks.userId, userId))
  return and(eq(tables.words.id, id), inArray(tables.words.deckId, userDecks))
}

export async function loadWords(deckId: number): Promise<WordDTO[]> {
  const rows = await useDB().select().from(tables.words)
    .where(eq(tables.words.deckId, deckId))
    .orderBy(asc(tables.words.id))
  return rows.map(toWordDTO)
}

/** One of the user's words together with its deck, or undefined (also for another user's word). */
export async function findWordWithDeck(userId: string, id: number): Promise<{ word: WordRow, deck: DeckRow } | undefined> {
  const [row] = await useDB().select({
    word: tables.words,
    deck: tables.decks,
    language: tables.userLanguages.name,
    level: tables.userLanguages.level,
  }).from(tables.words)
    .innerJoin(tables.decks, eq(tables.words.deckId, tables.decks.id))
    .innerJoin(tables.userLanguages, eq(tables.decks.targetLanguageId, tables.userLanguages.id))
    .where(and(eq(tables.words.id, id), eq(tables.decks.userId, userId)))
  return row && { word: row.word, deck: { ...row.deck, language: row.language, level: row.level } }
}

export async function getWordWithDeckOr404(userId: string, id: number) {
  const found = await findWordWithDeck(userId, id)
  if (!found) throw notFound()
  return found
}

export async function updateWord(userId: string, id: number, changes: WordChanges): Promise<WordDTO> {
  if (!Object.keys(changes).length) return toWordDTO((await getWordWithDeckOr404(userId, id)).word)
  const [row] = await useDB().update(tables.words).set(changes).where(owned(userId, id)).returning()
  if (!row) throw notFound()
  return toWordDTO(row)
}

/** Deletes the word and, through the foreign key, its review history. */
export async function deleteWord(userId: string, id: number): Promise<WordRow> {
  const [row] = await useDB().delete(tables.words).where(owned(userId, id)).returning()
  if (!row) throw notFound()
  return row
}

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

/** "term ; translation", "term - translation", "term = translation" or a tab; a lone word has no translation yet. */
export function parseWordLines(text: string): WordEntry[] {
  const entries: WordEntry[] = []
  for (const line of text.split(/\r?\n/)) {
    const parts = line.split(/\t|;|\s[-–—]\s|\s?=\s?/).map(p => p.trim()).filter(Boolean)
    if (!parts.length) continue
    entries.push({ term: parts[0]!, translation: parts.length > 1 ? parts.slice(1).join(' / ') : undefined })
  }
  return entries
}

/**
 * Add words to a deck. Entries without a translation (or all of them, with `enrich`)
 * are completed by the AI (translation and note); an AI failure never blocks words that already have a translation.
 */
export async function addWords(deck: DeckRow, entries: WordEntry[], opts: { enrich: boolean }): Promise<AddWordsResult> {
  const db = useDB()
  const existing = new Set(
    (await db.select({ term: tables.words.term }).from(tables.words).where(eq(tables.words.deckId, deck.id)))
      .map(r => r.term.toLowerCase()),
  )
  const fresh = entries.filter((e) => {
    const key = e.term.toLowerCase()
    if (existing.has(key)) return false
    existing.add(key)
    return true
  })
  const duplicates = entries.length - fresh.length

  const generated = new Map<string, Generated>()
  let aiError: string | undefined
  const toEnrich = opts.enrich ? fresh : fresh.filter(w => !w.translation)
  try {
    const native = toEnrich.length ? await requireNativeLanguage(deck.userId) : ''
    for (let i = 0; i < toEnrich.length; i += ENRICH_BATCH) {
      limitAi(deck.userId)
      const res = await enrichWords({
        target: deck.language,
        native,
        words: toEnrich.slice(i, i + ENRICH_BATCH),
      })
      for (const g of res) generated.set(g.term.toLowerCase(), g)
    }
  }
  catch (e) {
    aiError = errorText(e)
  }

  const skipped: string[] = []
  const rows: (typeof tables.words.$inferInsert)[] = []
  for (const w of fresh) {
    const g = generated.get(w.term.toLowerCase())
    const translation = w.translation ?? g?.translation
    if (translation) rows.push({ deckId: deck.id, term: w.term, translation, note: w.note || g?.note || null })
    else skipped.push(w.term)
  }
  if (rows.length) await db.insert(tables.words).values(rows)
  return { added: rows.length, duplicates, skipped, aiError }
}
