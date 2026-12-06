import type { SessionPayload } from '#shared/types'

/** Today's session: every new word and every word that is due. No batches, no daily cap. */
export default defineEventHandler(async (event): Promise<SessionPayload> => {
  const deck = await getDeckOr404(await requireUserId(event), paramId(event))
  const now = Date.now()
  const words = (await loadWords(deck.id)).filter(w => w.isNew || (w.due ?? 0) <= now)
  return { deck: toDeckDTO(deck), words, plan: await planFor(deck) }
})
