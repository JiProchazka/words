import type { H3Event } from 'h3'

declare module 'h3' {
  interface H3EventContext {
    /** The logged-in Supabase user, set by server/middleware/auth.ts for every /api/** request. */
    userId?: string
  }
}

/**
 * The id of the logged-in user. Fails closed: a route that the auth middleware did not cover has no
 * user on its event, so it answers 401 instead of running without one.
 */
export function requireUserId(event: H3Event): string {
  const { userId } = event.context
  if (!userId) throw createError({ statusCode: 401, statusMessage: 'Not logged in' })
  return userId
}
