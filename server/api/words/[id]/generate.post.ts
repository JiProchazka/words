import { and, eq, ne } from 'drizzle-orm'
import { z } from 'zod'
import type { WordDTO } from '#shared/types'
import { levenshtein } from '#shared/utils/text'

const Body = z.object({
  kind: z.enum(['mnemonic', 'contrast']),
})

/** How many of the deck's most similar-looking words the AI gets to pick the mix-up from. */
const CONTRAST_CANDIDATES = 12

/** Let the AI write a mnemonic for a word, or explain which word it gets mixed up with. */
export default defineEventHandler(async (event): Promise<WordDTO> => {
  const { kind } = await readValidatedBody(event, Body.parse)
  const { userId, word, prompt } = await loadWordPrompt(event)

  if (kind === 'mnemonic') {
    const mnemonic = await generateMnemonic(prompt)
    return mnemonic ? updateWord(userId, word.id, { mnemonic }) : toWordDTO(word)
  }

  const others = await useDB().select({ term: tables.words.term, translation: tables.words.translation })
    .from(tables.words)
    .where(and(eq(tables.words.deckId, word.deckId), ne(tables.words.id, word.id)))
  const term = word.term.toLowerCase()
  const nearest = others
    .map(other => ({ other, distance: levenshtein(other.term.toLowerCase(), term) }))
    .sort((a, b) => a.distance - b.distance)
    .slice(0, CONTRAST_CANDIDATES)
    .map(x => x.other)
  const contrast = await generateContrast(prompt, nearest)
  return contrast ? updateWord(userId, word.id, { contrast }) : toWordDTO(word)
})
