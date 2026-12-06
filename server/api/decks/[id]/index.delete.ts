import { eq } from 'drizzle-orm'

export default defineEventHandler(async (event) => {
  const id = paramId(event)
  await getDeckOr404(await requireUserId(event), id)
  await useDB().delete(tables.decks).where(eq(tables.decks.id, id))
  return { ok: true }
})
