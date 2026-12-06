import { createHash, timingSafeEqual } from 'node:crypto'
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js'
import { eq } from 'drizzle-orm'
import { z } from 'zod'

/**
 * A small MCP server (Streamable HTTP) at POST /mcp.
 * Every request must carry the key from MCP_API_KEY (.env):
 *   Authorization: Bearer <key>     (or  x-api-key: <key>)
 * It has no login, so it acts as the one user named by MCP_USER_ID (.env): it only sees and creates that user's decks.
 */

const sha = (s: string) => createHash('sha256').update(s).digest()

function authorised(event: Parameters<typeof getHeader>[0], key: string): boolean {
  const bearer = getHeader(event, 'authorization')?.match(/^Bearer\s+(.+)$/i)?.[1]
  const given = (bearer ?? getHeader(event, 'x-api-key') ?? '').trim()
  // hash both sides so the comparison has equal length and constant time
  return timingSafeEqual(sha(given), sha(key))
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
    description: 'Add one word to a vocabulary deck. deckId is required: if the user did not say which deck, call list_decks and ask them (or create_deck if they want a new one). If the translation is left out, the AI fills it in. A word already in the deck is not added twice.',
    inputSchema: {
      term: z.string().trim().min(1).describe('The word in the language being learned'),
      deckId: z.number().int().optional().describe('Deck id from list_decks or create_deck. Do not guess it; ask the user'),
      translation: z.string().trim().optional().describe('Translation into the learner\'s language; leave out to let the AI provide it'),
      note: z.string().trim().optional().describe('Optional note: cognate, etymology or a memory hook'),
      enrich: z.boolean().optional().describe('Also let the AI add a note on cognates or etymology (default false)'),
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

    const r = await addWords(deck, [{ term, translation, note }], { enrich: enrich ?? false })
    if (r.added) return text(`Added "${term}" to "${deck.name}".${r.aiError ? ` (AI step failed: ${r.aiError})` : ''}`)
    if (r.duplicates) return text(`"${term}" is already in "${deck.name}".`)
    return text(`Could not add "${term}": no translation was given and ${r.aiError ?? 'the AI could not provide one'}.`, true)
  })

  return server
}

export default defineEventHandler(async (event) => {
  const key = process.env.MCP_API_KEY?.trim()
  if (!key) {
    throw createError({ statusCode: 503, statusMessage: 'MCP is disabled: set MCP_API_KEY in .env and restart the server.' })
  }
  if (!authorised(event, key)) {
    setResponseHeader(event, 'WWW-Authenticate', 'Bearer realm="words"')
    throw createError({ statusCode: 401, statusMessage: 'Missing or wrong API key.' })
  }

  const userId = process.env.MCP_USER_ID?.trim()
  if (!userId || !z.string().uuid().safeParse(userId).success) {
    throw createError({ statusCode: 503, statusMessage: 'MCP is disabled: set MCP_USER_ID in .env to the Supabase user id that owns the decks, and restart the server.' })
  }

  // Stateless: a fresh server and transport per request, plain JSON responses.
  const server = buildServer(userId)
  const transport = new WebStandardStreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true })
  await server.connect(transport)
  return transport.handleRequest(toWebRequest(event))
})
