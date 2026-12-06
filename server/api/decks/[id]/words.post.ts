import { z } from 'zod'

const Body = z.object({
  text: z.string().min(1),
  /** Ask the AI for notes and example sentences for every word. */
  enrich: z.boolean().default(false),
})

/** "term ; translation", "term - translation", "term = translation" or a tab; a lone word has no translation yet. */
function parseLines(text: string): WordEntry[] {
  const out: WordEntry[] = []
  for (const line of text.split(/\r?\n/)) {
    const l = line.trim()
    if (!l) continue
    const parts = l.split(/\t|;|\s[-–—]\s|\s?=\s?/).map(p => p.trim()).filter(Boolean)
    out.push({ term: parts[0]!, translation: parts.length > 1 ? parts.slice(1).join(' / ') : undefined })
  }
  return out
}

export default defineEventHandler(async (event) => {
  const deck = await getDeckOr404(await requireUserId(event), paramId(event))
  const body = await readValidatedBody(event, Body.parse)
  return addWords(deck, parseLines(body.text), { enrich: body.enrich })
})
