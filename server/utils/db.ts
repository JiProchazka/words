import { mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import { migrate } from 'drizzle-orm/better-sqlite3/migrator'
import * as schema from '../db/schema'

export const tables = schema

type DB = ReturnType<typeof createDb>

function createDb() {
  const file = resolve(process.env.DATABASE_PATH ?? '.data/words.db')
  mkdirSync(dirname(file), { recursive: true })
  const sqlite = new Database(file)
  sqlite.pragma('journal_mode = WAL')
  sqlite.pragma('foreign_keys = ON')
  const db = drizzle(sqlite, { schema })
  migrate(db, { migrationsFolder: resolve('drizzle') })
  return db
}

const g = globalThis as unknown as { __wordsDb?: DB }

/** Single shared SQLite connection; migrations run on first use. */
export function useDB(): DB {
  return (g.__wordsDb ??= createDb())
}
