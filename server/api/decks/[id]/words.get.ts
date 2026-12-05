export default defineEventHandler(async (event) => {
  const deck = await getDeckOr404(paramId(event))
  return loadWords(deck.id)
})
