import { z } from 'zod'

const Body = z.object({
  name: languageNameSchema,
  level: levelSchema.default(DEFAULT_LEVEL),
})

/** Start learning a language. */
export default defineEventHandler(async (event) => {
  const userId = requireUserId(event)
  const { id } = await addLanguage(userId, await readValidatedBody(event, Body.parse))
  return { id }
})
