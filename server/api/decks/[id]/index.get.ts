import type { DeckWithPlan } from '#shared/types'

export default defineEventHandler(async (event): Promise<DeckWithPlan> => {
  const deck = await getDeckOr404(await requireUserId(event), paramId(event))
  return { ...toDeckDTO(deck), plan: await planFor(deck) }
})
