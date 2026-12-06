/** Stop learning a language. This also deletes every deck that teaches it, with all its words. */
export default defineEventHandler(async (event) => {
  await deleteLanguage(requireUserId(event), paramId(event))
  return { ok: true }
})
