import { z } from 'zod'

const Body = z.object({
  name: z.string().trim().min(1).max(80),
  targetLang: z.string().min(2),
  nativeLang: z.string().min(2),
  deadline: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
})

export default defineEventHandler(async (event) => {
  const userId = await requireUserId(event)
  const body = await readValidatedBody(event, Body.parse)
  const [deck] = await useDB().insert(tables.decks).values({
    userId,
    name: body.name,
    targetLang: body.targetLang,
    nativeLang: body.nativeLang,
    deadline: body.deadline ?? null,
  }).returning()
  return toDeckDTO(deck!)
})
