import { eq } from 'drizzle-orm'

/** The user's level per learnable language, A1 where none has been set. */
export default defineEventHandler(async (event): Promise<Record<string, Level>> => {
  const userId = requireUserId(event)
  const rows = await useDB().select().from(tables.userLanguageLevels).where(eq(tables.userLanguageLevels.userId, userId))
  const saved = new Map(rows.map(r => [r.lang, r.level]))
  return Object.fromEntries(LEARNABLE_LANGUAGES.map(l => [l.code, LEVELS.find(level => level === saved.get(l.code)) ?? DEFAULT_LEVEL]))
})
