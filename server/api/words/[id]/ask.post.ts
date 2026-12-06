import { convertToModelMessages, createUIMessageStreamResponse, streamText, toUIMessageStream, validateUIMessages } from 'ai'
import { z } from 'zod'

const Body = z.object({
  messages: z.array(z.object({ role: z.enum(['user', 'assistant']) }).loose()).min(1).max(40),
  story: z.object({
    situation: z.string().trim().min(1).max(1000),
    question: z.string().trim().min(1).max(1000),
    answer: z.string().trim().max(500).optional(),
    feedback: z.string().trim().max(1000).optional(),
  }),
})

/**
 * The side chat on an AI story. The browser sends the whole conversation and the story it is
 * about; the answer streams back in the AI SDK UI message format. Nothing is stored.
 */
export default defineEventHandler(async (event) => {
  const userId = await requireUserId(event)
  const word = await getWordOr404(userId, paramId(event))
  const deck = await getDeckOr404(userId, word.deckId)
  const body = await readValidatedBody(event, Body.parse)

  const messages = await validateUIMessages({ messages: body.messages })
    .catch(() => { throw createError({ statusCode: 400, statusMessage: 'Invalid messages' }) })
  const asked = messages.flatMap(m => m.parts).map(p => (p.type === 'text' ? p.text.length : 0)).reduce((a, b) => a + b, 0)
  if (asked > 8000) throw createError({ statusCode: 413, statusMessage: 'This conversation is too long. Start a new one.' })

  const aborted = new AbortController()
  event.node.res.on('close', () => aborted.abort())

  const result = streamText({
    model: streamingModel(),
    instructions: storyChatInstructions({
      target: languageLabel(deck.targetLang),
      native: languageLabel(deck.nativeLang),
      term: word.term,
      translation: word.translation,
      level: await getUserLevel(event, deck.targetLang),
      story: body.story,
    }),
    messages: await convertToModelMessages(messages),
    abortSignal: AbortSignal.any([aborted.signal, AbortSignal.timeout(120_000)]),
  })

  return createUIMessageStreamResponse({
    stream: toUIMessageStream({
      stream: result.stream,
      onError: e => (e instanceof Error && e.message ? `The AI could not answer: ${e.message}` : 'The AI could not answer. Try again.'),
    }),
  })
})
