import { eq } from 'drizzle-orm'

/** The learner has dealt with the leech (mnemonic, new sentence, ...): start counting again. */
export default defineEventHandler(async (event) => {
  const id = paramId(event)
  await useDB().update(tables.words).set({ failures: 0, leech: false }).where(eq(tables.words.id, id))
  return loadWord(id)
})
