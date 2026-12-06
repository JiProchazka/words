import { desc, eq } from 'drizzle-orm'
import type { DeckWithPlan } from '#shared/types'

export default defineEventHandler(async (event): Promise<DeckWithPlan[]> => {
  const userId = await requireUserId(event)
  const decks = await useDB().select().from(tables.decks)
    .where(eq(tables.decks.userId, userId))
    .orderBy(desc(tables.decks.id))
  return Promise.all(decks.map(async d => ({ ...toDeckDTO(d), plan: await planFor(d) })))
})
