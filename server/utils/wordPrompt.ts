import type { H3Event } from 'h3'

/**
 * Everything an AI route about one word starts from: the caller's word (404 if it is not theirs),
 * its deck, and the prompt context built from them. Counts against the caller's AI rate limit.
 */
export async function loadWordPrompt(event: H3Event) {
  const userId = requireUserId(event)
  const { word, deck } = await getWordWithDeckOr404(userId, paramId(event))
  limitAi(userId)
  const prompt: WordPrompt = {
    target: deck.language,
    native: await requireNativeLanguage(userId),
    term: word.term,
    translation: word.translation,
    level: toLevel(deck.level),
  }
  return { userId, word, deck, prompt }
}
