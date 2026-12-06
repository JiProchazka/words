import { z } from 'zod'
import type { DeckWithPlan } from '#shared/types'

const Body = z.object({
  name: deckNameSchema.optional(),
  deadline: deadlineSchema.nullable().optional(),
})

export default defineEventHandler(async (event): Promise<DeckWithPlan> => {
  const userId = requireUserId(event)
  const id = paramId(event)
  const body = await readValidatedBody(event, Body.parse)
  return withPlan(await updateDeck(userId, id, body))
})
