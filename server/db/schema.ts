import { sql } from 'drizzle-orm'
import { boolean, index, integer, pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core'

const id = () => integer('id').primaryKey().generatedAlwaysAsIdentity()
const createdAt = () => timestamp('created_at', { withTimezone: true }).notNull().defaultNow()

/**
 * The languages of a user, as they named them on the Settings page: the ones they learn, each with
 * a CEFR level, and their own language (`isNative`), which translations and explanations are written in.
 */
export const userLanguages = pgTable('user_languages', {
  id: id(),
  /** Supabase auth user id. */
  userId: uuid('user_id').notNull(),
  /** Free text, e.g. "Slovenian". The AI prompts use it as it is. */
  name: text('name').notNull(),
  /** A1..C2 for a language being learned; null for the user's own language. */
  level: text('level'),
  isNative: boolean('is_native').notNull().default(false),
  createdAt: createdAt(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, t => [
  // A user cannot have the same language twice, whatever the capitals.
  uniqueIndex('user_languages_user_name_key').on(t.userId, sql`lower(${t.name})`),
  // A user has at most one own language.
  uniqueIndex('user_languages_one_native_key').on(t.userId).where(sql`${t.isNative}`),
]).enableRLS()

export const decks = pgTable('decks', {
  id: id(),
  /** Owner: the Supabase auth user id. Words belong to a deck, so they are owned through it. */
  userId: uuid('user_id').notNull(),
  name: text('name').notNull(),
  /** The language the deck teaches. Deleting a language deletes its decks (and their words). */
  targetLanguageId: integer('target_language_id').notNull().references(() => userLanguages.id, { onDelete: 'cascade' }),
  /** YYYY-MM-DD, local date. */
  deadline: text('deadline'),
  createdAt: createdAt(),
}, t => [index('decks_user_idx').on(t.userId), index('decks_target_language_idx').on(t.targetLanguageId)]).enableRLS()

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
