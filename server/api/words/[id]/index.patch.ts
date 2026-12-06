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
  const userId = await requireUserId(event)
  await getWordRowOr404(userId, id)
  const body = await readValidatedBody(event, Body.parse)
  if (Object.keys(body).length) {
    await useDB().update(tables.words).set(body).where(eq(tables.words.id, id))
  }
  return getWordOr404(userId, id)
})
