import { sql } from 'drizzle-orm'
import { index, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core'

const now = sql`(unixepoch() * 1000)`

export const decks = sqliteTable('decks', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull(),
  targetLang: text('target_lang').notNull(),
  nativeLang: text('native_lang').notNull(),
  /** YYYY-MM-DD, local date. */
  deadline: text('deadline'),
  createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull().default(now),
})

export const words = sqliteTable('words', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  deckId: integer('deck_id').notNull().references(() => decks.id, { onDelete: 'cascade' }),
  term: text('term').notNull(),
  translation: text('translation').notNull(),
  note: text('note'),
  mnemonic: text('mnemonic'),
  contrast: text('contrast'),
  /** 0..LADDER.length. A word with stage === LADDER.length has graduated. */
  stage: integer('stage').notNull().default(0),
  introducedAt: integer('introduced_at', { mode: 'timestamp_ms' }),
  /** ts-fsrs card as JSON, set once the word graduates. */
  card: text('card'),
  due: integer('due', { mode: 'timestamp_ms' }),
  failures: integer('failures').notNull().default(0),
  leech: integer('leech', { mode: 'boolean' }).notNull().default(false),
  createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull().default(now),
}, t => [index('words_deck_idx').on(t.deckId), index('words_due_idx').on(t.due)])

export const sentences = sqliteTable('sentences', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  wordId: integer('word_id').notNull().references(() => words.id, { onDelete: 'cascade' }),
  /** Full sentence in the target language. */
  text: text('text').notNull(),
  /** The exact form of the word as it appears in `text` (blanked in cloze). */
  gap: text('gap').notNull(),
  translation: text('translation'),
  source: text('source').notNull().default('user'),
  lastUsedAt: integer('last_used_at', { mode: 'timestamp_ms' }),
  createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull().default(now),
}, t => [index('sentences_word_idx').on(t.wordId)])

export const reviews = sqliteTable('reviews', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  wordId: integer('word_id').notNull().references(() => words.id, { onDelete: 'cascade' }),
  format: text('format').notNull(),
  correct: integer('correct', { mode: 'boolean' }).notNull(),
  at: integer('at', { mode: 'timestamp_ms' }).notNull().default(now),
})
