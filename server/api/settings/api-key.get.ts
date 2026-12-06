import { eq } from 'drizzle-orm'
import type { ApiKeyStatus } from '#shared/types'

/** Whether the user has an MCP API key. Never returns the key. */
export default defineEventHandler(async (event): Promise<ApiKeyStatus> => {
  const userId = await requireUserId(event)
  const [row] = await useDB().select().from(tables.userApiKeys).where(eq(tables.userApiKeys.userId, userId))
  return { exists: !!row, prefix: row?.keyPrefix ?? null, createdAt: row?.createdAt.getTime() ?? null }
})
