import type { DeckWithPlan } from '#shared/types'

export default defineEventHandler(async (event): Promise<DeckWithPlan[]> => {
  return withPlans(await listDecks(requireUserId(event)))
})
