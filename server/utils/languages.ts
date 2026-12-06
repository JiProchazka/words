import { and, asc, eq, sql } from 'drizzle-orm'
import type { LearnedLanguage, UserLanguages } from '#shared/types'

export type LanguageRow = typeof tables.userLanguages.$inferSelect

const t = () => tables.userLanguages

/** One of the user's learned languages; never their own language, and never another user's row. */
const ownedLearned = (userId: string, id: number) => and(eq(t().id, id), eq(t().userId, userId), eq(t().isNative, false))

const notFound = () => createError({ statusCode: 404, statusMessage: 'Language not found' })

/** Postgres reports a broken unique index with this code; here that is always "this name is taken". */
async function nameMustBeFree<T>(name: string, write: () => Promise<T>): Promise<T> {
  try {
    return await write()
  }
  catch (e) {
    const code = (e as { code?: string, cause?: { code?: string } })
    if (code.code === '23505' || code.cause?.code === '23505') {
      throw createError({ statusCode: 409, statusMessage: `You already have a language called "${name}".` })
    }
    throw e
  }
}

export async function listLanguages(userId: string): Promise<UserLanguages> {
  const db = useDB()
  const rows = await db.select().from(t()).where(eq(t().userId, userId)).orderBy(asc(t().name))
  const decks = await db.select({
    id: tables.decks.id,
    name: tables.decks.name,
    languageId: tables.decks.targetLanguageId,
    wordCount: sql<number>`count(${tables.words.id})::int`,
  }).from(tables.decks)
    .leftJoin(tables.words, eq(tables.words.deckId, tables.decks.id))
    .where(eq(tables.decks.userId, userId))
    .groupBy(tables.decks.id)
    .orderBy(asc(tables.decks.id))

  const learned: LearnedLanguage[] = rows.filter(r => !r.isNative).map(r => ({
    id: r.id,
    name: r.name,
    level: toLevel(r.level),
    decks: decks.filter(d => d.languageId === r.id).map(({ id, name, wordCount }) => ({ id, name, wordCount })),
  }))
  return { native: rows.find(r => r.isNative)?.name ?? null, learned }
}

/** The name of the user's own language. Decks cannot exist without it, so a missing one is a setup gap. */
export async function requireNativeLanguage(userId: string): Promise<string> {
  const [row] = await useDB().select({ name: t().name }).from(t()).where(and(eq(t().userId, userId), eq(t().isNative, true)))
  if (!row) throw createError({ statusCode: 409, statusMessage: 'Set your own language on the Settings page first.' })
  return row.name
}

export async function findLearnedLanguage(userId: string, id: number): Promise<LanguageRow | undefined> {
  const [row] = await useDB().select().from(t()).where(ownedLearned(userId, id))
  return row
}

export function setNativeLanguage(userId: string, name: string): Promise<void> {
  return nameMustBeFree(name, async () => {
    const db = useDB()
    const updated = await db.update(t()).set({ name, updatedAt: new Date() })
      .where(and(eq(t().userId, userId), eq(t().isNative, true)))
      .returning({ id: t().id })
    if (!updated.length) await db.insert(t()).values({ userId, name, isNative: true })
  })
}

export function addLanguage(userId: string, input: { name: string, level: Level }): Promise<LanguageRow> {
  return nameMustBeFree(input.name, async () => {
    const [row] = await useDB().insert(t()).values({ userId, name: input.name, level: input.level }).returning()
    return row!
  })
}

export function updateLanguage(userId: string, id: number, changes: { name?: string, level?: Level }): Promise<LanguageRow> {
  return nameMustBeFree(changes.name ?? '', async () => {
    const [row] = await useDB().update(t()).set({ ...changes, updatedAt: new Date() }).where(ownedLearned(userId, id)).returning()
    if (!row) throw notFound()
    return row
  })
}

/** Deletes the language and, through the foreign keys, every deck that teaches it with all its words. */
export async function deleteLanguage(userId: string, id: number): Promise<void> {
  const deleted = await useDB().delete(t()).where(ownedLearned(userId, id)).returning({ id: t().id })
  if (!deleted.length) throw notFound()
}
