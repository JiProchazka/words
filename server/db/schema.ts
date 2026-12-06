import { boolean, index, integer, pgTable, primaryKey, text, timestamp, uuid } from 'drizzle-orm/pg-core'

const id = () => integer('id').primaryKey().generatedAlwaysAsIdentity()
const createdAt = () => timestamp('created_at', { withTimezone: true }).notNull().defaultNow()

export const decks = pgTable('decks', {
  id: id(),
  /** Owner: the Supabase auth user id. Words belong to a deck, so they are owned through it. */
  userId: uuid('user_id').notNull(),
  name: text('name').notNull(),
  targetLang: text('target_lang').notNull(),
  nativeLang: text('native_lang').notNull(),
  /** YYYY-MM-DD, local date. */
  deadline: text('deadline'),
  createdAt: createdAt(),
}, t => [index('decks_user_idx').on(t.userId)]).enableRLS()

export const words = pgTable('words', {
  id: id(),
  deckId: integer('deck_id').notNull().references(() => decks.id, { onDelete: 'cascade' }),
  term: text('term').notNull(),
  translation: text('translation').notNull(),
  note: text('note'),
  mnemonic: text('mnemonic'),
  contrast: text('contrast'),
  /** ts-fsrs card as JSON. Null until the word has been tested once, i.e. while it is new. */
  card: text('card'),
  due: timestamp('due', { withTimezone: true }),
  failures: integer('failures').notNull().default(0),
  leech: boolean('leech').notNull().default(false),
  createdAt: createdAt(),
}, t => [index('words_deck_idx').on(t.deckId), index('words_due_idx').on(t.due)]).enableRLS()

export const reviews = pgTable('reviews', {
  id: id(),
  wordId: integer('word_id').notNull().references(() => words.id, { onDelete: 'cascade' }),
  format: text('format').notNull(),
  correct: boolean('correct').notNull(),
  at: timestamp('at', { withTimezone: true }).notNull().defaultNow(),
}).enableRLS()

/** A user's CEFR level (A1..C2) for one language. A missing row means A1. */
export const userLanguageLevels = pgTable('user_language_levels', {
  /** Supabase auth user id. */
  userId: uuid('user_id').notNull(),
  lang: text('lang').notNull(),
  level: text('level').notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, t => [primaryKey({ columns: [t.userId, t.lang] })]).enableRLS()

/**
 * The MCP API key of a user. One per user (the primary key). Only a SHA-256 hash is stored, so a key
 * can be shown once, when it is created, and never again.
 */
export const userApiKeys = pgTable('user_api_keys', {
  userId: uuid('user_id').primaryKey(),
  keyHash: text('key_hash').notNull().unique(),
  /** The first characters of the key, so the user can tell which key is active. Not secret. */
  keyPrefix: text('key_prefix').notNull(),
  createdAt: createdAt(),
}).enableRLS()
