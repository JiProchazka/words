import { and, asc, eq, inArray, sql } from 'drizzle-orm'
import type { DeckDTO, Plan, WordDTO } from '#shared/types'

type WordRow = typeof tables.words.$inferSelect
type DeckRow = typeof tables.decks.$inferSelect

export function toWordDTO(w: WordRow): WordDTO {
  return {
    id: w.id,
    deckId: w.deckId,
    term: w.term,
    translation: w.translation,
    note: w.note,
    mnemonic: w.mnemonic,
    contrast: w.contrast,
    isNew: w.card === null,
    due: w.due?.getTime() ?? null,
    failures: w.failures,
    leech: w.leech,
  }
}

export function toDeckDTO(d: DeckRow): DeckDTO {
  return { id: d.id, name: d.name, targetLang: d.targetLang, nativeLang: d.nativeLang, deadline: d.deadline, createdAt: d.createdAt.getTime() }
}

export async function loadWords(deckId: number, ids?: number[]): Promise<WordDTO[]> {
  const rows = await useDB().select().from(tables.words)
    .where(ids ? and(eq(tables.words.deckId, deckId), inArray(tables.words.id, ids)) : eq(tables.words.deckId, deckId))
    .orderBy(asc(tables.words.id))
  return rows.map(toWordDTO)
}

/**
 * A deck of this user. Another user's deck is reported as not found, the same as a missing one,
 * so ids cannot be probed.
 */
export async function getDeckOr404(userId: string, id: number): Promise<DeckRow> {
  const [deck] = await useDB().select().from(tables.decks)
    .where(and(eq(tables.decks.id, id), eq(tables.decks.userId, userId)))
  if (!deck) throw createError({ statusCode: 404, statusMessage: 'Deck not found' })
  return deck
}

/** A word in one of this user's decks (words are owned through their deck), else 404. */
export async function getWordRowOr404(userId: string, id: number): Promise<WordRow> {
  const [row] = await useDB().select({ word: tables.words }).from(tables.words)
    .innerJoin(tables.decks, eq(tables.words.deckId, tables.decks.id))
    .where(and(eq(tables.words.id, id), eq(tables.decks.userId, userId)))
  if (!row) throw createError({ statusCode: 404, statusMessage: 'Word not found' })
  return row.word
}

export async function getWordOr404(userId: string, id: number): Promise<WordDTO> {
  return toWordDTO(await getWordRowOr404(userId, id))
}

export function paramId(event: Parameters<typeof getRouterParam>[0], name = 'id'): number {
  const n = Number(getRouterParam(event, name))
  if (!Number.isInteger(n)) throw createError({ statusCode: 400, statusMessage: `Invalid ${name}` })
  return n
}

export async function planFor(deck: DeckRow): Promise<Plan> {
  const w = tables.words
  // count/sum return bigint in Postgres, which the driver hands back as a string: cast to int
  const [c] = await useDB().select({
    total: sql<number>`count(*)::int`,
    newCount: sql<number>`coalesce(sum(case when ${w.card} is null then 1 else 0 end), 0)::int`,
    dueCount: sql<number>`coalesce(sum(case when ${w.card} is not null and ${w.due} <= now() then 1 else 0 end), 0)::int`,
    leechCount: sql<number>`coalesce(sum(case when ${w.leech} then 1 else 0 end), 0)::int`,
  }).from(w).where(eq(w.deckId, deck.id))
  const { total, newCount, dueCount, leechCount } = c!
  return {
    total,
    newCount,
    learned: total - newCount,
    dueCount,
    leechCount,
    daysLeft: deck.deadline ? Math.max(0, daysUntil(deck.deadline) + 1) : null,
  }
}
