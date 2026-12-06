import type { DeckWithPlan } from '#shared/types'

export default defineEventHandler(async (event): Promise<DeckWithPlan> => {
  return withPlan(await getDeckOr404(requireUserId(event), paramId(event)))
})
