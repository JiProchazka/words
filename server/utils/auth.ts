import type { H3Event } from 'h3'
import { serverSupabaseUser } from '#supabase/server'

/** The id of the logged-in Supabase user. /api/** is already guarded; this is for per-user data. */
export async function requireUserId(event: H3Event): Promise<string> {
  const user = await serverSupabaseUser(event).catch(() => null)
  if (!user?.sub) throw createError({ statusCode: 401, statusMessage: 'Not logged in' })
  return user.sub
}
