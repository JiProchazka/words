import { z } from 'zod'
import type { DeckDTO } from '#shared/types'

const Body = z.object({
  name: deckNameSchema,
  /** One of the user's learned languages, from the Settings page. */
  languageId: idSchema,
  deadline: deadlineSchema.nullable().optional(),
})

export default defineEventHandler(async (event): Promise<DeckDTO> => {
  const userId = requireUserId(event)
  const body = await readValidatedBody(event, Body.parse)
  return toDeckDTO(await createDeck(userId, body))
})
