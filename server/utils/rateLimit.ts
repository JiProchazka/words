interface Window { count: number, resetAt: number }

const windows = new Map<string, Window>()

/**
 * A fixed-window counter in memory: at most `limit` calls per `windowMs` for a key, then 429.
 * It lives in this process, so with several server instances each one counts on its own.
 */
export function rateLimit(key: string, limit: number, windowMs: number) {
  const now = Date.now()
  if (windows.size > 10_000) {
    for (const [k, w] of windows) if (w.resetAt <= now) windows.delete(k)
  }
  const current = windows.get(key)
  if (!current || current.resetAt <= now) {
    windows.set(key, { count: 1, resetAt: now + windowMs })
    return
  }
  if (current.count >= limit) {
    throw createError({ statusCode: 429, statusMessage: 'Too many requests. Wait a moment and try again.' })
  }
  current.count++
}

/** Every AI call costs money, so one user gets a bounded number of them per minute. */
export function limitAi(userId: string) {
  rateLimit(`ai:${userId}`, 60, 60_000)
}
