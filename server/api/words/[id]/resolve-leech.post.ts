import type { WordDTO } from '#shared/types'

/** The learner has dealt with the leech (a mnemonic, a note, ...): start counting again. */
export default defineEventHandler((event): Promise<WordDTO> => {
  return updateWord(requireUserId(event), paramId(event), { failures: 0, leech: false })
})
