import { createHash, randomBytes } from 'node:crypto'
import type { H3Event } from 'h3'
import { eq } from 'drizzle-orm'

/** Keys are 192 random bits, so a plain SHA-256 is enough to store (and look up) them safely. */
export const hashApiKey = (key: string) => createHash('sha256').update(key).digest('hex')

export function generateApiKey() {
  const key = `wk_${randomBytes(24).toString('base64url')}`
  return { key, prefix: key.slice(0, 8), hash: hashApiKey(key) }
}

/**
 * The user whose API key a request carries (`Authorization: Bearer <key>` or `x-api-key: <key>`), or null.
 * The lookup is by hash, so the key itself is never compared and never stored.
 */
export async function userIdForApiKey(event: H3Event): Promise<string | null> {
  const bearer = getHeader(event, 'authorization')?.match(/^Bearer\s+(.+)$/i)?.[1]
  const given = (bearer ?? getHeader(event, 'x-api-key') ?? '').trim()
  // Real keys are 35 characters; do not hash whatever else a client sends.
  if (!given || given.length > 200) return null
  const [row] = await useDB().select({ userId: tables.userApiKeys.userId }).from(tables.userApiKeys)
    .where(eq(tables.userApiKeys.keyHash, hashApiKey(given)))
  return row?.userId ?? null
}
