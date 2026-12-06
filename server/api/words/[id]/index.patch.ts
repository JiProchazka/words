import { z } from 'zod'
import type { WordDTO } from '#shared/types'

const Body = z.object({
  term: termSchema.optional(),
  translation: translationSchema.optional(),
  note: noteSchema.nullable().optional(),
  mnemonic: noteSchema.nullable().optional(),
  contrast: noteSchema.nullable().optional(),
})

export default defineEventHandler(async (event): Promise<WordDTO> => {
  const userId = requireUserId(event)
  const id = paramId(event)
  return updateWord(userId, id, await readValidatedBody(event, Body.parse))
})
