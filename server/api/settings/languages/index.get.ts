import type { UserLanguages } from '#shared/types'

/** The user's own language and the languages they learn, each with its level and its decks. */
export default defineEventHandler((event): Promise<UserLanguages> => {
  return listLanguages(requireUserId(event))
})
