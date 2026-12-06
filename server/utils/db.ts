import { drizzle } from 'drizzle-orm/postgres-js'
import postgres from 'postgres'
import * as schema from '../db/schema'

export const tables = schema

/** A deck as the app reads it: with the name and level of the language it teaches. */
export type DeckRow = typeof schema.decks.$inferSelect & { language: string, level: string | null }
export type WordRow = typeof schema.words.$inferSelect

type DB = ReturnType<typeof createDb>

function createDb() {
  const url = process.env.DATABASE_URL?.trim()
  if (!url) {
    throw createError({ statusCode: 503, statusMessage: 'The database is not configured. Set DATABASE_URL in .env (your Supabase connection string) and restart the server.' })
  }
  const local = /@(localhost|127\.0\.0\.1|\[::1\])(:|\/|$)/.test(url)
  // prepare: false because Supabase's pooler in transaction mode does not support prepared statements.
  const client = postgres(url, { prepare: false, ssl: local ? false : 'require', max: 10 })
  return drizzle({ client, schema })
}

const g = globalThis as unknown as { __wordsDb?: DB }

/** One shared connection pool for the whole server. */
export function useDB(): DB {
  return (g.__wordsDb ??= createDb())
}
