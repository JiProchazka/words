import { z } from 'zod'

const Body = z.object({
  /** One word per line; see parseWordLines for the format. */
  text: z.string().min(1).max(50_000),
  /** Ask the AI for notes and example sentences for every word. */
  enrich: z.boolean().default(false),
})

const Entries = z.array(z.object({ term: termSchema, translation: translationSchema.optional() }))
  .min(1)
  .max(MAX_WORDS_PER_REQUEST)

export default defineEventHandler(async (event): Promise<AddWordsResult> => {
  const deck = await getDeckOr404(requireUserId(event), paramId(event))
  const body = await readValidatedBody(event, Body.parse)
  const entries = Entries.safeParse(parseWordLines(body.text))
  if (!entries.success) {
    throw createError({ statusCode: 400, statusMessage: `Add between 1 and ${MAX_WORDS_PER_REQUEST} words at a time, each at most 200 characters long.` })
  }
  return addWords(deck, entries.data, { enrich: body.enrich })
})
