import { desc } from 'drizzle-orm'
import type { DeckWithPlan } from '#shared/types'

export default defineEventHandler(async (): Promise<DeckWithPlan[]> => {
  const decks = await useDB().select().from(tables.decks).orderBy(desc(tables.decks.id))
  return Promise.all(decks.map(async d => ({ ...toDeckDTO(d), plan: await planFor(d) })))
})
