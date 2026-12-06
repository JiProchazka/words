import { z } from 'zod'

const Body = z.object({
  situation: z.string().min(1),
  question: z.string().min(1),
  answer: z.string().trim().min(1).max(500),
})

/** Send the scenario and the learner's answer back to the AI for a verdict. */
export default defineEventHandler(async (event) => {
  const word = await loadWord(paramId(event))
  if (!word) throw createError({ statusCode: 404, statusMessage: 'Word not found' })
  const deck = await getDeckOr404(word.deckId)
  const body = await readValidatedBody(event, Body.parse)
  const r = await evaluateAnswer({
    target: languageLabel(deck.targetLang),
    native: languageLabel(deck.nativeLang),
    term: word.term,
    translation: word.translation,
    level: await getUserLevel(event, deck.targetLang),
    ...body,
  })
  const verdict = r?.verdict === 'correct' || r?.verdict === 'almost' ? r.verdict : 'wrong'
  return {
    verdict,
    correct: verdict !== 'wrong',
    feedback: r?.feedback ?? '',
    corrected: r?.corrected ?? '',
    modelAnswer: r?.modelAnswer ?? '',
  }
})
