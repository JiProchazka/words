import { serverSupabaseUser } from '#supabase/server'

// Every /api/** route needs a logged-in Supabase user. (/mcp has its own API-key auth.)
export default defineEventHandler(async (event) => {
  if (!event.path.startsWith('/api/')) return
  const user = await serverSupabaseUser(event).catch(() => null)
  if (!user) throw createError({ statusCode: 401, statusMessage: 'Not logged in' })
})
