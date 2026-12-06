import { createOpenAICompatible } from '@ai-sdk/openai-compatible'
import { APICallError, generateText } from 'ai'
import type { z } from 'zod'

/**
 * AI goes through an OpenAI-compatible endpoint (OpenCode by default). Configure it in .env:
 *   OPENCODE_API_KEY, OPENCODE_BASE_URL, OPENCODE_MODEL
 * One model serves every AI feature: notes, scenarios, judging and the side chat.
 */
export const AI_TIMEOUT_MS = 120_000

export function aiModel() {
  const apiKey = process.env.OPENCODE_API_KEY?.trim()
  const baseURL = process.env.OPENCODE_BASE_URL?.trim().replace(/\/$/, '')
  const model = process.env.OPENCODE_MODEL?.trim()
  if (!apiKey || !baseURL || !model) {
    throw createError({ statusCode: 503, statusMessage: 'AI is not configured. Set OPENCODE_API_KEY, OPENCODE_BASE_URL and OPENCODE_MODEL in .env and restart the server.' })
  }
  return createOpenAICompatible({ name: 'opencode', apiKey, baseURL }).chatModel(model)
}

/**
 * What the user is told when an AI call fails. The provider's own message stays in the server log:
 * it can name the model, the account or the upstream URL, which is not the user's business.
 */
export function aiErrorMessage(e: unknown): string {
  if (isError(e)) return e.statusMessage ?? e.message
  console.error('[ai]', e)
  const status = APICallError.isInstance(e) ? e.statusCode : undefined
  if (status === 401 || status === 403) return 'The AI service refused the server\'s API key.'
  if (status === 429) return 'The AI service is busy. Try again in a moment.'
  if (e instanceof Error && e.name === 'TimeoutError') return 'The AI took too long to answer. Try again.'
  return 'The AI could not answer. Try again.'
}

function extractJson(text: string): unknown {
  const t = text.trim().replace(/^```(?:json)?\s*|\s*```$/g, '')
  try {
    return JSON.parse(t)
  }
  catch {
    // Some models wrap the JSON in a sentence: take the outermost object or array.
    const start = t.search(/[[{]/)
    const end = Math.max(t.lastIndexOf('}'), t.lastIndexOf(']'))
    if (start < 0 || end <= start) return undefined
    try {
      return JSON.parse(t.slice(start, end + 1))
    }
    catch {
      return undefined
    }
  }
}

/** Ask the model for JSON and check it against `schema`: a model's answer is untrusted input like any other. */
export async function askJson<T>(schema: z.ZodType<T>, instructions: string, prompt: string): Promise<T> {
  const model = aiModel()
  let text: string
  try {
    ({ text } = await generateText({
      model,
      instructions: `${instructions}\n\nReply with a single JSON value and nothing else: no prose, no code fences.`,
      prompt,
      maxRetries: 0,
      abortSignal: AbortSignal.timeout(AI_TIMEOUT_MS),
    }))
  }
  catch (e) {
    const status = APICallError.isInstance(e) ? e.statusCode : undefined
    throw createError({ statusCode: status === 401 || status === 403 ? 503 : 502, statusMessage: aiErrorMessage(e) })
  }
  const parsed = schema.safeParse(extractJson(text))
  if (!parsed.success) throw createError({ statusCode: 502, statusMessage: 'The AI gave an answer that could not be used. Try again.' })
  return parsed.data
}
