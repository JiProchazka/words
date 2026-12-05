import { boolean, index, integer, pgTable, text, timestamp } from 'drizzle-orm/pg-core'

const id = () => integer('id').primaryKey().generatedAlwaysAsIdentity()
const createdAt = () => timestamp('created_at', { withTimezone: true }).notNull().defaultNow()

export const decks = pgTable('decks', {
  id: id(),
  name: text('name').notNull(),
  targetLang: text('target_lang').notNull(),
  nativeLang: text('native_lang').notNull(),
  /** YYYY-MM-DD, local date. */
  deadline: text('deadline'),
  createdAt: createdAt(),
})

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
}, t => [index('words_deck_idx').on(t.deckId), index('words_due_idx').on(t.due)])

export const reviews = pgTable('reviews', {
  id: id(),
  wordId: integer('word_id').notNull().references(() => words.id, { onDelete: 'cascade' }),
  format: text('format').notNull(),
  correct: boolean('correct').notNull(),
  at: timestamp('at', { withTimezone: true }).notNull().defaultNow(),
})
