import type { CreatedApiKey } from '#shared/types'

/**
 * Create the user's MCP API key. A user has one key: creating again replaces it, and the old key stops
 * working. The key is in this response only; just its hash is stored.
 */
export default defineEventHandler(async (event): Promise<CreatedApiKey> => {
  const userId = await requireUserId(event)
  const { key, prefix, hash } = generateApiKey()
  const createdAt = new Date()
  await useDB().insert(tables.userApiKeys)
    .values({ userId, keyHash: hash, keyPrefix: prefix, createdAt })
    .onConflictDoUpdate({
      target: tables.userApiKeys.userId,
      set: { keyHash: hash, keyPrefix: prefix, createdAt },
    })
  return { key, exists: true, prefix, createdAt: createdAt.getTime() }
})
