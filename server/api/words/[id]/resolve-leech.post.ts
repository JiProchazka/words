import { eq } from 'drizzle-orm'

/** The learner has dealt with the leech (a mnemonic, a note, ...): start counting again. */
export default defineEventHandler(async (event) => {
  const id = paramId(event)
  const userId = await requireUserId(event)
  await getWordRowOr404(userId, id)
  await useDB().update(tables.words).set({ failures: 0, leech: false }).where(eq(tables.words.id, id))
  return getWordOr404(userId, id)
})
