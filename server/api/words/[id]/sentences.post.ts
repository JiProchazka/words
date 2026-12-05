import { z } from 'zod'

const Body = z.object({
  text: z.string().trim().min(3),
  translation: z.string().trim().optional(),
})

export default defineEventHandler(async (event) => {
  const id = paramId(event)
  const word = await loadWord(id)
  if (!word) throw createError({ statusCode: 404, statusMessage: 'Word not found' })
  const body = await readValidatedBody(event, Body.parse)
  const { text, gap } = parseSentence(body.text, word.term)
  await useDB().insert(tables.sentences).values({
    wordId: id, text, gap, translation: body.translation || null, source: 'user',
  })
  return loadWord(id)
})
