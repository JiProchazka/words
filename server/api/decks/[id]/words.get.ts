export default defineEventHandler(async (event) => {
  const deck = await getDeckOr404(await requireUserId(event), paramId(event))
  return loadWords(deck.id)
})
