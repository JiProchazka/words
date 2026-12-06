export default defineEventHandler(async (event) => {
  await deleteWord(requireUserId(event), paramId(event))
  return { ok: true }
})
