import { z } from 'zod'

const Body = z.object({ name: languageNameSchema })

/** Set the user's own language: the one translations and explanations are written in. */
export default defineEventHandler(async (event) => {
  const userId = requireUserId(event)
  const { name } = await readValidatedBody(event, Body.parse)
  await setNativeLanguage(userId, name)
  return { name }
})
