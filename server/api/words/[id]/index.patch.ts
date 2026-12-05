import { eq } from 'drizzle-orm'
import { z } from 'zod'

const Body = z.object({
  term: z.string().trim().min(1).optional(),
  translation: z.string().trim().min(1).optional(),
  note: z.string().trim().nullable().optional(),
  mnemonic: z.string().trim().nullable().optional(),
  contrast: z.string().trim().nullable().optional(),
})

export default defineEventHandler(async (event) => {
  const id = paramId(event)
  const body = await readValidatedBody(event, Body.parse)
  if (Object.keys(body).length) {
    await useDB().update(tables.words).set(body).where(eq(tables.words.id, id))
  }
  const word = await loadWord(id)
  if (!word) throw createError({ statusCode: 404, statusMessage: 'Word not found' })
  return word
})
