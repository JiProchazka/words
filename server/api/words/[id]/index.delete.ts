import { eq } from 'drizzle-orm'

export default defineEventHandler(async (event) => {
  await useDB().delete(tables.words).where(eq(tables.words.id, paramId(event)))
  return { ok: true }
})
