import { and, desc, eq, inArray, sql } from 'drizzle-orm'
import type { DeckWithPlan, Plan } from '#shared/types'

/** Every query here is scoped to the owner, so another user's deck behaves exactly like a missing one. */
const owned = (userId: string, id: number) => and(eq(tables.decks.id, id), eq(tables.decks.userId, userId))

const notFound = () => createError({ statusCode: 404, statusMessage: 'Deck not found' })

export function listDecks(userId: string): Promise<DeckRow[]> {
  return useDB().select().from(tables.decks)
    .where(eq(tables.decks.userId, userId))
    .orderBy(desc(tables.decks.id))
}

export async function findDeck(userId: string, id: number): Promise<DeckRow | undefined> {
  const [deck] = await useDB().select().from(tables.decks).where(owned(userId, id))
  return deck
}

export async function getDeckOr404(userId: string, id: number): Promise<DeckRow> {
  const deck = await findDeck(userId, id)
  if (!deck) throw notFound()
  return deck
}

export async function createDeck(userId: string, input: {
  name: string
  targetLang: string
  nativeLang: string
  deadline?: string | null
}): Promise<DeckRow> {
  const [deck] = await useDB().insert(tables.decks).values({
    userId,
    name: input.name,
    targetLang: input.targetLang,
    nativeLang: input.nativeLang,
    deadline: input.deadline ?? null,
  }).returning()
  return deck!
}

export async function updateDeck(userId: string, id: number, changes: { name?: string, deadline?: string | null }): Promise<DeckRow> {
  if (!Object.keys(changes).length) return getDeckOr404(userId, id)
  const [deck] = await useDB().update(tables.decks).set(changes).where(owned(userId, id)).returning()
  if (!deck) throw notFound()
  return deck
}

export async function deleteDeck(userId: string, id: number): Promise<void> {
  const deleted = await useDB().delete(tables.decks).where(owned(userId, id)).returning({ id: tables.decks.id })
  if (!deleted.length) throw notFound()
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
  // count() is a bigint in Postgres, which the driver hands back as a string: cast to int.
  const rows = await useDB().select({
    deckId: w.deckId,
    total: sql<number>`count(*)::int`,
    newCount: sql<number>`count(*) filter (where ${w.card} is null)::int`,
    dueCount: sql<number>`count(*) filter (where ${w.card} is not null and ${w.due} <= now())::int`,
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
