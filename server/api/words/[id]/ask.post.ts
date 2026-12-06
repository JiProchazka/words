import { convertToModelMessages, createUIMessageStreamResponse, streamText, toUIMessageStream, validateUIMessages } from 'ai'
import { z } from 'zod'

/** Only text goes to the model: the chat has no use for files or tool calls, and they would cost tokens. */
const Message = z.object({
  id: z.string().max(100),
  role: z.enum(['user', 'assistant']),
  parts: z.array(z.looseObject({ type: z.string() })).max(50),
}).transform(m => ({
  id: m.id,
  role: m.role,
  parts: m.parts.flatMap(p => (p.type === 'text' && typeof p.text === 'string' ? [{ type: 'text' as const, text: p.text }] : [])),
}))

const Body = z.object({
  messages: z.array(Message).min(1).max(40),
  story: z.object({
    situation: scenarioTextSchema,
    question: scenarioTextSchema,
    answer: z.string().trim().max(500).optional(),
    feedback: z.string().trim().max(1000).optional(),
  }),
})

const MAX_CONVERSATION_CHARS = 8000

/**
 * The side chat on an AI story. The browser sends the whole conversation and the story it is
 * about; the answer streams back in the AI SDK UI message format. Nothing is stored.
 */
export default defineEventHandler(async (event) => {
  const body = await readValidatedBody(event, Body.parse)
  const { prompt } = await loadWordPrompt(event)

  const messages = await validateUIMessages({ messages: body.messages.filter(m => m.parts.length) })
    .catch(() => { throw createError({ statusCode: 400, statusMessage: 'Invalid messages' }) })
  const length = body.messages.flatMap(m => m.parts).reduce((sum, p) => sum + p.text.length, 0)
  if (length > MAX_CONVERSATION_CHARS) throw createError({ statusCode: 413, statusMessage: 'This conversation is too long. Start a new one.' })

  const aborted = new AbortController()
  event.node.res.on('close', () => aborted.abort())

  const result = streamText({
    model: aiModel(),
    instructions: storyChatInstructions({ ...prompt, story: body.story }),
    messages: await convertToModelMessages(messages),
    abortSignal: AbortSignal.any([aborted.signal, AbortSignal.timeout(AI_TIMEOUT_MS)]),
  })

  return createUIMessageStreamResponse({
    stream: toUIMessageStream({ stream: result.stream, onError: aiErrorMessage }),
  })
})
