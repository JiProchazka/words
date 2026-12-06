import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js'
import { eq } from 'drizzle-orm'
import { z } from 'zod'

/**
 * A small MCP server (Streamable HTTP) at POST /mcp.
 * Every request must carry a user's API key (created on the Settings page):
 *   Authorization: Bearer <key>     (or  x-api-key: <key>)
 * The key identifies the user, so a request only sees and creates that user's decks.
 */

/** The user a request's API key belongs to, or null. Only the key's hash is stored. */
async function userForKey(event: Parameters<typeof getHeader>[0]): Promise<string | null> {
  const bearer = getHeader(event, 'authorization')?.match(/^Bearer\s+(.+)$/i)?.[1]
  const given = (bearer ?? getHeader(event, 'x-api-key') ?? '').trim()
  if (!given) return null
  const [row] = await useDB().select({ userId: tables.userApiKeys.userId }).from(tables.userApiKeys)
    .where(eq(tables.userApiKeys.keyHash, hashApiKey(given)))
  return row?.userId ?? null
}

const text = (t: string, isError = false) => ({ content: [{ type: 'text' as const, text: t }], ...(isError ? { isError: true } : {}) })

function buildServer(userId: string): McpServer {
  const userDecks = () => useDB().select().from(tables.decks).where(eq(tables.decks.userId, userId))

  const server = new McpServer({ name: 'words', version: '1.0.0' })

  server.registerTool('list_decks', {
    title: 'List decks',
    description: 'List the vocabulary decks with their ids, languages and word counts.',
    annotations: { readOnlyHint: true },
  }, async () => {
    const decks = await userDecks()
    const rows = await Promise.all(decks.map(async (d) => {
      const plan = await planFor(d)
      return `${d.id}: ${d.name} (${languageLabel(d.targetLang)} from ${languageLabel(d.nativeLang)}, ${plan.total} words)`
    }))
    return text(rows.length ? rows.join('\n') : 'No decks yet.')
  })

  server.registerTool('create_deck', {
    title: 'Create a deck',
    description: 'Create a new vocabulary deck (Slovenian words, Czech translations). Only use this when the user explicitly asks for a new deck.',
    inputSchema: {
      name: z.string().trim().min(1).max(80).describe('Name of the deck'),
      deadline: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().describe('Optional deadline, YYYY-MM-DD'),
    },
    annotations: { readOnlyHint: false, destructiveHint: false },
  }, async ({ name, deadline }) => {
    const [deck] = await useDB().insert(tables.decks).values({
      userId, name, targetLang: TARGET_LANG, nativeLang: NATIVE_LANG, deadline: deadline ?? null,
    }).returning()
    return text(`Created deck ${deck!.id}: "${deck!.name}". Pass deckId ${deck!.id} to add_word to put words in it.`)
  })

  server.registerTool('add_word', {
    title: 'Add a word',
    description: 'Add one word to a vocabulary deck. deckId is required: if the user did not say which deck, call list_decks and ask them (or create_deck if they want a new one). If the translation is left out, the AI fills it in. enrich is also required: ask the user whether the AI should generate a note (cognate, etymology or memory hook) for the word, the same as the website does. A word already in the deck is not added twice.',
    inputSchema: {
      term: z.string().trim().min(1).describe('The word in the language being learned'),
      deckId: z.number().int().optional().describe('Deck id from list_decks or create_deck. Do not guess it; ask the user'),
      translation: z.string().trim().optional().describe('Translation into the learner\'s language; leave out to let the AI provide it'),
      note: z.string().trim().optional().describe('Optional note: cognate, etymology or a memory hook'),
      enrich: z.boolean().optional().describe('Let the server generate a short AI note (cognate, etymology or memory hook) for the word. Do not guess it; ask the user. A note you pass yourself is kept'),
    },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true },
  }, async ({ term, translation, note, deckId, enrich }) => {
    const decks = await userDecks()
    const list = decks.map(d => `${d.id}: ${d.name}`).join('\n')

    if (deckId === undefined) {
      // Never pick a deck on the user's behalf, even when there is only one.
      return text(`No deck was given, so "${term}" was NOT added. Ask the user which deck it goes in${decks.length ? `:\n${list}` : ' (there are no decks yet)'}\nor whether to create a new one (create_deck), then call add_word again with deckId.`)
    }
    const deck = decks.find(d => d.id === deckId)
    if (!deck) return text(`There is no deck with id ${deckId}.${decks.length ? ` Existing decks:\n${list}` : ''} Ask the user which one they mean.`, true)

    if (enrich === undefined) {
      return text(`It was not said whether the AI should generate a note, so "${term}" was NOT added. Ask the user: should the server generate a note (cognate, etymology or memory hook) for this word? Then call add_word again with enrich true or false.`)
    }

    const r = await addWords(deck, [{ term, translation, note }], { enrich })
    if (r.added) return text(`Added "${term}" to "${deck.name}".${r.aiError ? ` (AI step failed: ${r.aiError})` : ''}`)
    if (r.duplicates) return text(`"${term}" is already in "${deck.name}".`)
    return text(`Could not add "${term}": no translation was given and ${r.aiError ?? 'the AI could not provide one'}.`, true)
  })

  server.registerTool('list_words', {
    title: 'List words in a deck',
    description: 'List the words of a deck with their ids, translations and notes. Use it to find the wordId that update_word and delete_word need.',
    inputSchema: {
      deckId: z.number().int().describe('Deck id from list_decks'),
      search: z.string().trim().optional().describe('Only words whose term or translation contains this text'),
    },
    annotations: { readOnlyHint: true },
  }, async ({ deckId, search }) => {
    const deck = (await userDecks()).find(d => d.id === deckId)
    if (!deck) return text(`There is no deck with id ${deckId}. Call list_decks to see the existing ones.`, true)
    const needle = search?.toLowerCase()
    const words = (await loadWords(deck.id))
      .filter(w => !needle || w.term.toLowerCase().includes(needle) || w.translation.toLowerCase().includes(needle))
    const rows = words.map(w => `${w.id}: ${w.term} = ${w.translation}${w.note ? ` (${w.note})` : ''}`)
    return text(rows.length ? rows.join('\n') : `No words${needle ? ' match' : ''} in "${deck.name}".`)
  })

  server.registerTool('update_word', {
    title: 'Edit a word',
    description: 'Change the term, translation or note of an existing word, and/or let the server (AI) generate the translation or note. Only the fields you pass are changed; pass an empty string as note to clear it. A field you pass yourself is never overwritten by generate. Get wordId from list_words. Do not guess it.',
    inputSchema: {
      wordId: z.number().int().describe('Word id from list_words'),
      term: z.string().trim().min(1).optional().describe('New term'),
      translation: z.string().trim().min(1).optional().describe('New translation'),
      note: z.string().trim().optional().describe('New note; empty string clears it'),
      generate: z.enum(['note', 'translation', 'both']).optional().describe('Let the server generate this with AI, replacing the current value: the note (cognate, etymology or memory hook), the translation, or both'),
    },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true },
  }, async ({ wordId, term, translation, note, generate }) => {
    const word = await findWord(userId, wordId)
    if (!word) return text(`There is no word with id ${wordId}. Call list_words to find it.`, true)
    const changes: Partial<typeof tables.words.$inferInsert> = {
      ...(term !== undefined && { term }),
      ...(translation !== undefined && { translation }),
      ...(note !== undefined && { note: note || null }),
    }
    if (!Object.keys(changes).length && !generate) return text('Nothing to change: pass term, translation, note or generate.', true)

    const notes: string[] = []
    if (generate) {
      const wantNote = generate !== 'translation' && note === undefined
      const wantTranslation = generate !== 'note' && translation === undefined
      if (wantNote || wantTranslation) {
        const deck = (await userDecks()).find(d => d.id === word.deckId)!
        try {
          const [g] = await enrichWords({
            target: languageLabel(deck.targetLang),
            native: languageLabel(deck.nativeLang),
            // Without a translation the AI writes one; with it, it only adds the note.
            words: [{ term: term ?? word.term, translation: wantTranslation ? undefined : (translation ?? word.translation) }],
          })
          if (wantTranslation && g?.translation) changes.translation = g.translation
          else if (wantTranslation) notes.push('the AI gave no translation')
          if (wantNote && g?.note) changes.note = g.note
          else if (wantNote) notes.push('the AI had no note to suggest')
        }
        catch (e) {
          return text(`Nothing was changed: the AI step failed: ${(e as { statusMessage?: string }).statusMessage ?? (e as Error).message}`, true)
        }
      }
    }

    if (Object.keys(changes).length) await useDB().update(tables.words).set(changes).where(eq(tables.words.id, word.id))
    const after = { ...word, ...changes }
    return text(`Updated word ${word.id}: ${after.term} = ${after.translation}${after.note ? ` (${after.note})` : ''}.${notes.length ? ` Not generated: ${notes.join('; ')}.` : ''}`)
  })

  server.registerTool('delete_word', {
    title: 'Delete a word',
    description: 'Permanently delete a word and its review history. Only use this when the user explicitly asks for it. Get wordId from list_words. Do not guess it.',
    inputSchema: {
      wordId: z.number().int().describe('Word id from list_words'),
    },
    annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true },
  }, async ({ wordId }) => {
    const word = await findWord(userId, wordId)
    if (!word) return text(`There is no word with id ${wordId}. Call list_words to find it.`, true)
    await useDB().delete(tables.words).where(eq(tables.words.id, word.id))
    return text(`Deleted "${word.term}" (${word.id}).`)
  })

  return server
}

/** One of the user's words, or null (also for another user's word). */
async function findWord(userId: string, id: number) {
  return getWordRowOr404(userId, id).catch(() => null)
}

export default defineEventHandler(async (event) => {
  const userId = await userForKey(event)
  if (!userId) {
    setResponseHeader(event, 'WWW-Authenticate', 'Bearer realm="words"')
    throw createError({ statusCode: 401, statusMessage: 'Missing or wrong API key. Create one on the Settings page.' })
  }

  // Stateless: a fresh server and transport per request, plain JSON responses.
  const server = buildServer(userId)
  const transport = new WebStandardStreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true })
  await server.connect(transport)
  return transport.handleRequest(toWebRequest(event))
})
