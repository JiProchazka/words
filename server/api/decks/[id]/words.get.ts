import type { WordDTO } from '#shared/types'

export default defineEventHandler(async (event): Promise<WordDTO[]> => {
  const deck = await getDeckOr404(requireUserId(event), paramId(event))
  return loadWords(deck.id)
})
