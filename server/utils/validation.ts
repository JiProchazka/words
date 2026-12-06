import type { H3Event } from 'h3'
import { z } from 'zod'

/** Ids are Postgres `integer` identity columns. */
const MAX_ID = 2_147_483_647

export const idSchema = z.number().int().positive().max(MAX_ID)
export const deckNameSchema = z.string().trim().min(1).max(80)
export const termSchema = z.string().trim().min(1).max(200)
export const translationSchema = z.string().trim().min(1).max(200)
/** The situation or the question of an AI-written scenario. */
export const scenarioTextSchema = z.string().trim().min(1).max(1000)
/** Notes, mnemonics and mix-up explanations. */
export const noteSchema = z.string().trim().max(1000)

/** YYYY-MM-DD that is a real calendar date. */
export const deadlineSchema = z.string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((day) => {
    const date = new Date(`${day}T00:00:00Z`)
    return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(day)
  }, 'Not a real date')

/** A language as the user names it. It goes into the AI prompts, so it is kept to what a name needs. */
export const languageNameSchema = z.string().trim().min(2).max(60)
  .regex(/^\p{L}[\p{L}\p{M}\p{N} '’().-]*$/u, 'Use letters only, for example "Slovenian" or "Portuguese (Brazil)"')
export const levelSchema = z.enum(LEVELS)

/** A numeric route parameter such as /api/decks/:id. */
export function paramId(event: H3Event, name = 'id'): number {
  const parsed = idSchema.safeParse(Number(getRouterParam(event, name)))
  if (!parsed.success) throw createError({ statusCode: 400, statusMessage: `Invalid ${name}` })
  return parsed.data
}

/** The message of an error thrown on the server, for reporting a failed step in a result. */
export function errorText(e: unknown): string {
  const err = e as { statusMessage?: string, message?: string }
  return err?.statusMessage || err?.message || 'Unknown error'
}
