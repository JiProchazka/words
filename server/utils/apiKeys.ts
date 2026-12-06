import { createHash, randomBytes } from 'node:crypto'

/** Keys are 192 random bits, so a plain SHA-256 is enough to store (and look up) them safely. */
export const hashApiKey = (key: string) => createHash('sha256').update(key).digest('hex')

export function generateApiKey() {
  const key = `wk_${randomBytes(24).toString('base64url')}`
  return { key, prefix: key.slice(0, 8), hash: hashApiKey(key) }
}
