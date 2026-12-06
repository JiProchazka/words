import { eq } from 'drizzle-orm'
import { z } from 'zod'

const Body = z.object({
  name: z.string().trim().min(1).max(80).optional(),
  deadline: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
})

export default defineEventHandler(async (event) => {
  const id = paramId(event)
  const userId = await requireUserId(event)
  await getDeckOr404(userId, id)
  const body = await readValidatedBody(event, Body.parse)
  await useDB().update(tables.decks).set(body).where(eq(tables.decks.id, id))
  const deck = await getDeckOr404(userId, id)
  return { ...toDeckDTO(deck), plan: await planFor(deck) }
})
