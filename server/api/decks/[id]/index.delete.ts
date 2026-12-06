export default defineEventHandler(async (event) => {
  await deleteDeck(requireUserId(event), paramId(event))
  return { ok: true }
})
