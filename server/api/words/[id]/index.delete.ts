import { eq } from 'drizzle-orm'

export default defineEventHandler(async (event) => {
  const word = await getWordRowOr404(await requireUserId(event), paramId(event))
  await useDB().delete(tables.words).where(eq(tables.words.id, word.id))
  return { ok: true }
})
