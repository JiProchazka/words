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
  const userId = requireUserId(event)
  const { word } = await getWordWithDeckOr404(userId, paramId(event))
  const body = await readValidatedBody(event, Body.parse)

  const now = new Date()
  const correct = body.recall && body.scenario !== false
  const card = review(word.card, correct, now)
  const failures = word.failures + (correct ? 0 : 1)
  const leech = word.leech || failures >= LEECH_AFTER

  // The review log and the new schedule belong together: both are written, or neither.
  const updated = await useDB().transaction(async (tx) => {
    await tx.insert(tables.reviews).values([
      { wordId: word.id, format: 'recall', correct: body.recall, at: now },
      ...(body.scenario === null ? [] : [{ wordId: word.id, format: 'scenario', correct: body.scenario, at: now }]),
    ])
    const [row] = await tx.update(tables.words)
      .set({ card: JSON.stringify(card), due: card.due, failures, leech })
      .where(eq(tables.words.id, word.id))
      .returning()
    return row!
  })

  return { word: toWordDTO(updated), newlyLeech: leech && !word.leech }
})
