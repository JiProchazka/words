import type { H3Event } from 'h3'
import { and, eq } from 'drizzle-orm'

/** The logged-in user's CEFR level for a language, A1 if they have not set one. */
export async function getUserLevel(event: H3Event, lang: string): Promise<Level> {
  const userId = await requireUserId(event)
  const [row] = await useDB().select({ level: tables.userLanguageLevels.level })
    .from(tables.userLanguageLevels)
    .where(and(eq(tables.userLanguageLevels.userId, userId), eq(tables.userLanguageLevels.lang, lang)))
  return (LEVELS.find(l => l === row?.level)) ?? DEFAULT_LEVEL
}
