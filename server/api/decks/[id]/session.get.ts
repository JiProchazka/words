import { and, asc, eq, isNull, isNotNull, lte, lt } from 'drizzle-orm'
import type { SessionItem, SessionPayload, WordDTO } from '#shared/types'
import { levenshtein } from '#shared/utils/text'

const BATCH_SIZE = 7
const MAX_REVIEWS = 40

/**
 * Pick new words that do not look alike: similar words learned together interfere.
 * Words are taken in list order, skipping close neighbours when possible.
 */
function pickDissimilar<T extends { term: string, translation: string }>(candidates: T[], count: number): T[] {
  const picked: T[] = []
  const clashes = (w: T) => picked.some(p =>
    levenshtein(p.term.toLowerCase(), w.term.toLowerCase()) <= 2
    || p.translation.toLowerCase().split(/\W+/)[0] === w.translation.toLowerCase().split(/\W+/)[0])
  for (const c of candidates) {
    if (picked.length >= count) break
    if (!clashes(c)) picked.push(c)
  }
  for (const c of candidates) {
    if (picked.length >= count) break
    if (!picked.includes(c)) picked.push(c)
  }
  return picked
}

export default defineEventHandler(async (event): Promise<SessionPayload> => {
  const deck = await getDeckOr404(paramId(event))
  const more = getQuery(event).more === '1'
  const db = useDB()
  const w = tables.words

  let plan = await planFor(deck)

  // 1. Unfinished batch from earlier, topped up with fresh words while today's quota allows.
  const inProgress = await db.select({ id: w.id }).from(w)
    .where(and(eq(w.deckId, deck.id), isNotNull(w.introducedAt), lt(w.stage, GRADUATED)))
    .orderBy(asc(w.introducedAt), asc(w.id))
  const batchIds = inProgress.map(r => r.id)

  const room = BATCH_SIZE - batchIds.length
  const quota = more ? BATCH_SIZE : plan.remainingToday
  const take = Math.min(room, quota)
  if (take > 0) {
    const candidates = await db.select().from(w)
      .where(and(eq(w.deckId, deck.id), isNull(w.introducedAt)))
      .orderBy(asc(w.id)).limit(60)
    const picked = pickDissimilar(candidates, take)
    const now = new Date()
    for (const p of picked) {
      await db.update(w).set({ introducedAt: now }).where(eq(w.id, p.id))
      batchIds.push(p.id)
    }
    plan = await planFor(deck)
  }

  // 2. Words that are due for review.
  const dueRows = await db.select({ id: w.id }).from(w)
    .where(and(eq(w.deckId, deck.id), isNotNull(w.due), lte(w.due, new Date()))).orderBy(asc(w.due)).limit(MAX_REVIEWS)
  const dueIds = dueRows.map(r => r.id).filter(id => !batchIds.includes(id))

  const all = await loadWords(deck.id)
  const byId = new Map(all.map(x => [x.id, x]))
  const pool = all.map(x => x.translation)

  const withDistractors = (word: WordDTO): SessionItem => {
    const others = [...new Set(pool.filter(t => t.toLowerCase() !== word.translation.toLowerCase()))]
    for (let i = others.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [others[i], others[j]] = [others[j]!, others[i]!]
    }
    return { word, distractors: others.slice(0, 3) }
  }

  return {
    deck: toDeckDTO(deck),
    reviews: dueIds.flatMap(id => (byId.get(id) ? [withDistractors(byId.get(id)!)] : [])),
    batch: batchIds.flatMap(id => (byId.get(id) ? [withDistractors(byId.get(id)!)] : [])),
    plan,
  }
})
