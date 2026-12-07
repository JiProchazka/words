import type { DeckWithPlan } from '#shared/types'

/** Starts the deck over: every word is new again and its review history is gone. */
export default defineEventHandler(async (event): Promise<DeckWithPlan> => {
  const userId = requireUserId(event)
  const id = paramId(event)
  await resetDeckProgress(userId, id)
  return withPlan(await getDeckOr404(userId, id))
})
