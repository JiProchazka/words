import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { LADDER, type AnswerResult } from '#shared/types'

/** After this many wrong answers a word becomes a leech and needs a different strategy. */
const LEECH_AFTER = 4

const Body = z.object({
  format: z.enum(['choice', 'recall', 'cloze', 'typed', 'scenario']),
  correct: z.boolean(),
  sentenceId: z.number().int().optional(),
})

export default defineEventHandler(async (event): Promise<AnswerResult> => {
  const id = paramId(event)
  const body = await readValidatedBody(event, Body.parse)
  const db = useDB()
  const [word] = await db.select().from(tables.words).where(eq(tables.words.id, id))
  if (!word) throw createError({ statusCode: 404, statusMessage: 'Word not found' })

  const now = new Date()
  await db.insert(tables.reviews).values({ wordId: id, format: body.format, correct: body.correct, at: now })
  if (body.sentenceId) {
    await db.update(tables.sentences).set({ lastUsedAt: now }).where(eq(tables.sentences.id, body.sentenceId))
  }

  let { stage, card, due, failures, leech } = word
  const wasLeech = leech

  if (stage < GRADUATED) {
    // Learning ladder: a word only moves up when it passes the format of its current rung.
    if (body.correct && body.format === LADDER[stage]) stage += 1
    if (stage >= GRADUATED) {
      const c = graduate(now)
      card = JSON.stringify(c)
      due = c.due
    }
  }
  else {
    const c = review(card, body.correct, now)
    card = JSON.stringify(c)
    due = c.due
  }

  if (!body.correct) {
    failures += 1
    if (failures >= LEECH_AFTER) leech = true
  }

  await db.update(tables.words).set({ stage, card, due, failures, leech }).where(eq(tables.words.id, id))
  const updated = (await loadWord(id))!
  return {
    stage,
    graduated: stage >= GRADUATED,
    leech,
    newlyLeech: leech && !wasLeech,
    due: due?.getTime() ?? null,
    word: updated,
  }
})
