/** Write a fresh scenario for the word. Not stored. */
export default defineEventHandler(async (event) => {
  const word = await loadWord(paramId(event))
  if (!word) throw createError({ statusCode: 404, statusMessage: 'Word not found' })
  const deck = await getDeckOr404(word.deckId)
  const s = await generateScenario({
    target: languageLabel(deck.targetLang),
    native: languageLabel(deck.nativeLang),
    term: word.term,
    translation: word.translation,
    level: await getUserLevel(event, deck.targetLang),
  })
  if (!s?.situation || !s?.question) {
    throw createError({ statusCode: 502, statusMessage: 'The AI did not write a usable scenario. Try again.' })
  }
  return { situation: s.situation, question: s.question }
})
