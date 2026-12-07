import { and, desc, eq, getTableColumns, inArray, sql } from 'drizzle-orm'
import type { DeckWithPlan, Plan } from '#shared/types'

/** Every query here is scoped to the owner, so another user's deck behaves exactly like a missing one. */
const owned = (userId: string, id: number) => and(eq(tables.decks.id, id), eq(tables.decks.userId, userId))

const notFound = () => createError({ statusCode: 404, statusMessage: 'Deck not found' })

/** Decks are always read together with the language they teach. */
function selectDecks() {
  return useDB().select({
    ...getTableColumns(tables.decks),
    language: tables.userLanguages.name,
    level: tables.userLanguages.level,
  }).from(tables.decks)
    .innerJoin(tables.userLanguages, eq(tables.decks.targetLanguageId, tables.userLanguages.id))
}

export function listDecks(userId: string): Promise<DeckRow[]> {
  return selectDecks().where(eq(tables.decks.userId, userId)).orderBy(desc(tables.decks.id))
}

export async function findDeck(userId: string, id: number): Promise<DeckRow | undefined> {
  const [deck] = await selectDecks().where(owned(userId, id))
  return deck
}

export async function getDeckOr404(userId: string, id: number): Promise<DeckRow> {
  const deck = await findDeck(userId, id)
  if (!deck) throw notFound()
  return deck
}

/** A new deck for one of the user's learned languages. The user's own language must be set by now. */
export async function createDeck(userId: string, input: {
  name: string
  languageId: number
  deadline?: string | null
}): Promise<DeckRow> {
  await requireNativeLanguage(userId)
  const language = await findLearnedLanguage(userId, input.languageId)
  if (!language) throw createError({ statusCode: 400, statusMessage: 'Pick one of the languages you learn. You can add them on the Settings page.' })
  const [deck] = await useDB().insert(tables.decks).values({
    userId,
    name: input.name,
    targetLanguageId: language.id,
    deadline: input.deadline ?? null,
  }).returning()
  return { ...deck!, language: language.name, level: language.level }
}

export async function updateDeck(userId: string, id: number, changes: { name?: string, deadline?: string | null }): Promise<DeckRow> {
  if (!Object.keys(changes).length) return getDeckOr404(userId, id)
  const updated = await useDB().update(tables.decks).set(changes).where(owned(userId, id)).returning({ id: tables.decks.id })
  if (!updated.length) throw notFound()
  return getDeckOr404(userId, id)
}

export async function deleteDeck(userId: string, id: number): Promise<void> {
  const deleted = await useDB().delete(tables.decks).where(owned(userId, id)).returning({ id: tables.decks.id })
  if (!deleted.length) throw notFound()
}

/**
 * Sets every word of the deck back to new: no FSRS card, no due date, no failures, not a leech, and no
 * review history. The words themselves, with their notes, mnemonics and mix-ups, stay.
 */
export async function resetDeckProgress(userId: string, id: number): Promise<void> {
  await useDB().transaction(async (tx) => {
    const [deck] = await tx.select({ id: tables.decks.id }).from(tables.decks).where(owned(userId, id))
    if (!deck) throw notFound()
    const deckWords = tx.select({ id: tables.words.id }).from(tables.words).where(eq(tables.words.deckId, deck.id))
    await tx.delete(tables.reviews).where(inArray(tables.reviews.wordId, deckWords))
    await tx.update(tables.words)
      .set({ card: null, due: null, failures: 0, leech: false })
      .where(eq(tables.words.deckId, deck.id))
  })
}

/** Whole days from today to a YYYY-MM-DD date, in the server's time zone; negative if in the past. */
function daysUntil(day: string, from = new Date()): number {
  const [y, m, d] = day.split('-').map(Number)
  const target = new Date(y!, (m ?? 1) - 1, d ?? 1)
  const today = new Date(from.getFullYear(), from.getMonth(), from.getDate())
  return Math.round((target.getTime() - today.getTime()) / 86_400_000)
}

/** The decks with their progress numbers, counted in one query for all of them. */
export async function withPlans(decks: DeckRow[]): Promise<DeckWithPlan[]> {
  if (!decks.length) return []
  const w = tables.words
  // Same rule as isDueToday: due any time before tomorrow.
  const tomorrow = startOfTomorrow().toISOString()
  // count() is a bigint in Postgres, which the driver hands back as a string: cast to int.
  const rows = await useDB().select({
    deckId: w.deckId,
    total: sql<number>`count(*)::int`,
    newCount: sql<number>`count(*) filter (where ${w.card} is null)::int`,
    dueCount: sql<number>`count(*) filter (where ${w.card} is not null and ${w.due} < ${tomorrow}::timestamptz)::int`,
    leechCount: sql<number>`count(*) filter (where ${w.leech})::int`,
  }).from(w).where(inArray(w.deckId, decks.map(d => d.id))).groupBy(w.deckId)
  const counts = new Map(rows.map(r => [r.deckId, r]))

  return decks.map((deck) => {
    const { total = 0, newCount = 0, dueCount = 0, leechCount = 0 } = counts.get(deck.id) ?? {}
    const plan: Plan = {
      total,
      newCount,
      learned: total - newCount,
      dueCount,
      leechCount,
      daysLeft: deck.deadline ? Math.max(0, daysUntil(deck.deadline) + 1) : null,
    }
    return { ...toDeckDTO(deck), plan }
  })
}

export async function withPlan(deck: DeckRow): Promise<DeckWithPlan> {
  return (await withPlans([deck]))[0]!
}
