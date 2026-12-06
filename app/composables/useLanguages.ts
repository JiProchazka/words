import type { UserLanguages } from '#shared/types'

/** The user's languages from Settings. Every caller shares one copy, so a change shows up everywhere. */
export function useLanguages() {
  return useFetch<UserLanguages>('/api/settings/languages', { key: 'user-languages' })
}
