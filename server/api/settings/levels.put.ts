import { z } from 'zod'

const Body = z.object({
  lang: z.enum(LEARNABLE_LANGUAGES.map(l => l.code) as [string, ...string[]]),
  level: z.enum(LEVELS),
})

/** Set the user's level for one language. */
export default defineEventHandler(async (event) => {
  const userId = await requireUserId(event)
  const { lang, level } = await readValidatedBody(event, Body.parse)
  await useDB().insert(tables.userLanguageLevels)
    .values({ userId, lang, level })
    .onConflictDoUpdate({
      target: [tables.userLanguageLevels.userId, tables.userLanguageLevels.lang],
      set: { level, updatedAt: new Date() },
    })
  return { lang, level }
})
