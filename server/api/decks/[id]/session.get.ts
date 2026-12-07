import type { SessionPayload } from '#shared/types'

/** Today's session: every new word and every word that is due. No batches, no daily cap. */
export default defineEventHandler(async (event): Promise<SessionPayload> => {
  const deck = await getDeckOr404(requireUserId(event), paramId(event))
  const words = (await loadWords(deck.id)).filter(w => w.isNew || w.isDue)
  const { plan, ...dto } = await withPlan(deck)
  return { deck: dto, words, plan }
})
