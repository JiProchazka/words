import { eq } from 'drizzle-orm'
import { z } from 'zod'
import type { ReviewResult } from '#shared/types'

/** After this many missed sessions a word becomes a leech and needs a different strategy. */
const LEECH_AFTER = 4

const Body = z.object({
  recall: z.boolean(),
  /** null when the scenario was skipped because the AI was unavailable. */
  scenario: z.boolean().nullable(),
})

/**
 * Called once a word has had both of its exercises. If either failed the word counts as
 * missed for scheduling, otherwise as good.
 */
export default defineEventHandler(async (event): Promise<ReviewResult> => {
  const id = paramId(event)
  const body = await readValidatedBody(event, Body.parse)
  const db = useDB()
  const [word] = await db.select().from(tables.words).where(eq(tables.words.id, id))
  if (!word) throw createError({ statusCode: 404, statusMessage: 'Word not found' })

  const now = new Date()
  const correct = body.recall && body.scenario !== false
  await db.insert(tables.reviews).values([
    { wordId: id, format: 'recall', correct: body.recall, at: now },
    ...(body.scenario === null ? [] : [{ wordId: id, format: 'scenario', correct: body.scenario, at: now }]),
  ])

  const card = review(word.card, correct, now)
  const failures = word.failures + (correct ? 0 : 1)
  const leech = word.leech || failures >= LEECH_AFTER
  await db.update(tables.words).set({ card: JSON.stringify(card), due: card.due, failures, leech }).where(eq(tables.words.id, id))

  return { word: (await loadWord(id))!, newlyLeech: leech && !word.leech }
})
