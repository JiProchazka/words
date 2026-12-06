import type { H3Event } from 'h3'
import { and, eq } from 'drizzle-orm'

/** A user's CEFR level for a language, A1 if they have not set one. */
export async function getUserLevel(userId: string, lang: string): Promise<Level> {
  const [row] = await useDB().select({ level: tables.userLanguageLevels.level })
    .from(tables.userLanguageLevels)
    .where(and(eq(tables.userLanguageLevels.userId, userId), eq(tables.userLanguageLevels.lang, lang)))
  return LEVELS.find(l => l === row?.level) ?? DEFAULT_LEVEL
}

/**
 * Everything an AI route about one word starts from: the caller's word (404 if it is not theirs),
 * its deck, and the prompt context built from them. Counts against the caller's AI rate limit.
 */
export async function loadWordPrompt(event: H3Event) {
  const userId = requireUserId(event)
  const { word, deck } = await getWordWithDeckOr404(userId, paramId(event))
  limitAi(userId)
  const prompt: WordPrompt = {
    target: languageLabel(deck.targetLang),
    native: languageLabel(deck.nativeLang),
    term: word.term,
    translation: word.translation,
    level: await getUserLevel(userId, deck.targetLang),
  }
  return { userId, word, deck, prompt }
}
