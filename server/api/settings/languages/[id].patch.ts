import { z } from 'zod'

const Body = z.object({
  name: languageNameSchema.optional(),
  level: levelSchema.optional(),
}).refine(body => body.name !== undefined || body.level !== undefined, 'Nothing to change')

/** Rename a learned language or change its level. Its decks follow, because they point to it. */
export default defineEventHandler(async (event) => {
  const userId = requireUserId(event)
  const id = paramId(event)
  await updateLanguage(userId, id, await readValidatedBody(event, Body.parse))
  return { ok: true }
})
