import { serverSupabaseUser } from '#supabase/server'

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS'])

/**
 * Guards every /api/** route. (/mcp has its own API-key auth.)
 *
 * - The session cookie must belong to a Supabase user; the verified id is kept on the event for the handlers.
 * - A request that changes something must come from this site. The session cookie is SameSite=Lax, which
 *   already keeps it off cross-site POSTs; refusing them here as well does not depend on the cookie setup.
 */
export default defineEventHandler(async (event) => {
  if (!event.path.startsWith('/api/')) return

  if (!SAFE_METHODS.has(event.method)) {
    // Browsers always send Sec-Fetch-Site; other clients (curl, tests) leave it out.
    const site = getHeader(event, 'sec-fetch-site')
    if (site && site !== 'same-origin' && site !== 'none') {
      throw createError({ statusCode: 403, statusMessage: 'Cross-site request refused' })
    }
  }

  const user = await serverSupabaseUser(event).catch(() => null)
  if (!user?.sub) throw createError({ statusCode: 401, statusMessage: 'Not logged in' })
  event.context.userId = user.sub
})
