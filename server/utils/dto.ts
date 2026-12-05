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

export async function loadWord(id: number): Promise<WordDTO | null> {
  const [row] = await useDB().select().from(tables.words).where(eq(tables.words.id, id))
  return row ? toWordDTO(row) : null
}

export async function getDeckOr404(id: number): Promise<DeckRow> {
  const [deck] = await useDB().select().from(tables.decks).where(eq(tables.decks.id, id))
  if (!deck) throw createError({ statusCode: 404, statusMessage: 'Deck not found' })
  return deck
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
