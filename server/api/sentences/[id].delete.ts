import { eq } from 'drizzle-orm'

export default defineEventHandler(async (event) => {
  const id = paramId(event)
  const [s] = await useDB().select().from(tables.sentences).where(eq(tables.sentences.id, id))
  if (!s) throw createError({ statusCode: 404, statusMessage: 'Sentence not found' })
  await useDB().delete(tables.sentences).where(eq(tables.sentences.id, id))
  return loadWord(s.wordId)
})
