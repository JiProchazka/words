import { and, asc, eq, inArray, sql } from 'drizzle-orm'
import type { DeckDTO, Plan, SentenceDTO, WordDTO } from '#shared/types'
import { LADDER } from '#shared/types'
import { startOfLocalDay } from './dates'

type WordRow = typeof tables.words.$inferSelect
type SentenceRow = typeof tables.sentences.$inferSelect
type DeckRow = typeof tables.decks.$inferSelect

export const GRADUATED = LADDER.length

export function toSentenceDTO(s: SentenceRow): SentenceDTO {
  return { id: s.id, wordId: s.wordId, text: s.text, gap: s.gap, translation: s.translation, source: s.source === 'ai' ? 'ai' : 'user' }
}

export function toWordDTO(w: WordRow, sentences: SentenceRow[] = []): WordDTO {
  return {
    id: w.id,
    deckId: w.deckId,
    term: w.term,
    translation: w.translation,
    note: w.note,
    mnemonic: w.mnemonic,
    contrast: w.contrast,
    stage: w.stage,
    graduated: w.stage >= GRADUATED,
    introducedAt: w.introducedAt?.getTime() ?? null,
    due: w.due?.getTime() ?? null,
    failures: w.failures,
    leech: w.leech,
    // least recently used first, so the cloze format gets a fresh sentence each time
    sentences: [...sentences]
      .sort((a, b) => (a.lastUsedAt?.getTime() ?? 0) - (b.lastUsedAt?.getTime() ?? 0))
      .map(toSentenceDTO),
  }
}

export function toDeckDTO(d: DeckRow): DeckDTO {
  return { id: d.id, name: d.name, targetLang: d.targetLang, nativeLang: d.nativeLang, deadline: d.deadline, createdAt: d.createdAt.getTime() }
}

export async function loadWords(deckId: number, ids?: number[]): Promise<WordDTO[]> {
  const db = useDB()
  const rows = await db.select().from(tables.words)
    .where(ids ? and(eq(tables.words.deckId, deckId), inArray(tables.words.id, ids)) : eq(tables.words.deckId, deckId))
    .orderBy(asc(tables.words.id))
  if (!rows.length) return []
  const sents = await db.select().from(tables.sentences).where(inArray(tables.sentences.wordId, rows.map(r => r.id)))
  const byWord = new Map<number, SentenceRow[]>()
  for (const s of sents) byWord.set(s.wordId, [...(byWord.get(s.wordId) ?? []), s])
  return rows.map(r => toWordDTO(r, byWord.get(r.id)))
}

export async function loadWord(id: number): Promise<WordDTO | null> {
  const db = useDB()
  const [row] = await db.select().from(tables.words).where(eq(tables.words.id, id))
  if (!row) return null
  const sents = await db.select().from(tables.sentences).where(eq(tables.sentences.wordId, id))
  return toWordDTO(row, sents)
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
  const db = useDB()
  const w = tables.words
  const [c] = await db.select({
    total: sql<number>`count(*)`,
    newCount: sql<number>`coalesce(sum(case when ${w.introducedAt} is null then 1 else 0 end), 0)`,
    inProgress: sql<number>`coalesce(sum(case when ${w.introducedAt} is not null and ${w.stage} < ${GRADUATED} then 1 else 0 end), 0)`,
    graduated: sql<number>`coalesce(sum(case when ${w.stage} >= ${GRADUATED} then 1 else 0 end), 0)`,
    dueCount: sql<number>`coalesce(sum(case when ${w.stage} >= ${GRADUATED} and ${w.due} <= ${Date.now()} then 1 else 0 end), 0)`,
    leechCount: sql<number>`coalesce(sum(case when ${w.leech} then 1 else 0 end), 0)`,
    introducedToday: sql<number>`coalesce(sum(case when ${w.introducedAt} >= ${startOfLocalDay().getTime()} then 1 else 0 end), 0)`,
  }).from(w).where(eq(w.deckId, deck.id))
  return computePlan({ ...c!, deadline: deck.deadline })
}
