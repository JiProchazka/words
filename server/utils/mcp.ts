import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { z } from 'zod'

const text = (t: string, isError = false) => ({ content: [{ type: 'text' as const, text: t }], ...(isError ? { isError: true } : {}) })

const describeWord = (w: { id: number, term: string, translation: string, note: string | null }) =>
  `${w.id}: ${w.term} = ${w.translation}${w.note ? ` (${w.note})` : ''}`

/** The MCP tools of one user. Every tool goes through the same owner-scoped helpers as the website's API. */
export function buildMcpServer(userId: string): McpServer {
  const server = new McpServer({ name: 'words', version: '1.0.0' })

  server.registerTool('list_decks', {
    title: 'List decks',
    description: 'List the vocabulary decks with their ids, languages and word counts.',
    annotations: { readOnlyHint: true },
  }, async () => {
    const decks = await withPlans(await listDecks(userId))
    const rows = decks.map(d => `${d.id}: ${d.name} (${d.language}, ${d.plan.total} words)`)
    return text(rows.length ? rows.join('\n') : 'No decks yet.')
  })

  server.registerTool('create_deck', {
    title: 'Create a deck',
    description: 'Create a new vocabulary deck for one of the languages the user learns (they keep that list on the website\'s Settings page). Only use this when the user explicitly asks for a new deck. If the user learns more than one language and did not say which one the deck is for, leave language out: the tool then lists the languages so you can ask.',
    inputSchema: {
      name: deckNameSchema.describe('Name of the deck'),
      language: z.string().trim().max(60).optional().describe('The language the deck teaches, by its name in the user\'s list. Do not guess it; ask the user'),
      deadline: deadlineSchema.optional().describe('Optional deadline, YYYY-MM-DD'),
    },
    annotations: { readOnlyHint: false, destructiveHint: false },
  }, async ({ name, language, deadline }) => {
    const { native, learned } = await listLanguages(userId)
    if (!native || !learned.length) {
      return text('No deck was created: the user has not set up their languages yet. Ask them to open the Settings page of the website and enter their own language and at least one language they learn.', true)
    }
    const names = learned.map(l => l.name).join(', ')
    // With one language there is nothing to choose; with several, never pick on the user's behalf.
    const wanted = language ? learned.find(l => l.name.toLowerCase() === language.toLowerCase()) : learned.length === 1 ? learned[0] : undefined
    if (!wanted && language) return text(`No deck was created: "${language}" is not one of the user's languages (${names}). Ask the user which one they mean, or to add it on the Settings page.`, true)
    if (!wanted) return text(`No deck was created: it was not said which language the deck is for. The user learns: ${names}. Ask them, then call create_deck again with language.`)
    const deck = await createDeck(userId, { name, languageId: wanted.id, deadline })
    return text(`Created deck ${deck.id}: "${deck.name}" (${deck.language}). Pass deckId ${deck.id} to add_word to put words in it.`)
  })

  server.registerTool('add_word', {
    title: 'Add a word',
    description: 'Add one word to a vocabulary deck. deckId is required: if the user did not say which deck, call list_decks and ask them (or create_deck if they want a new one). If the translation is left out, the AI fills it in. enrich is also required: ask the user whether the AI should generate a note (cognate, etymology or memory hook) for the word, the same as the website does. A word already in the deck is not added twice.',
    inputSchema: {
      term: termSchema.describe('The word in the language being learned'),
      deckId: idSchema.optional().describe('Deck id from list_decks or create_deck. Do not guess it; ask the user'),
      translation: translationSchema.optional().describe('Translation into the learner\'s language; leave out to let the AI provide it'),
      note: noteSchema.optional().describe('Optional note: cognate, etymology or a memory hook'),
      enrich: z.boolean().optional().describe('Let the server generate a short AI note (cognate, etymology or memory hook) for the word. Do not guess it; ask the user. A note you pass yourself is kept'),
    },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true },
  }, async ({ term, translation, note, deckId, enrich }) => {
    const decks = await listDecks(userId)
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
      deckId: idSchema.describe('Deck id from list_decks'),
      search: z.string().trim().max(200).optional().describe('Only words whose term or translation contains this text'),
    },
    annotations: { readOnlyHint: true },
  }, async ({ deckId, search }) => {
    const deck = await findDeck(userId, deckId)
    if (!deck) return text(`There is no deck with id ${deckId}. Call list_decks to see the existing ones.`, true)
    const needle = search?.toLowerCase()
    const words = (await loadWords(deck.id))
      .filter(w => !needle || w.term.toLowerCase().includes(needle) || w.translation.toLowerCase().includes(needle))
    return text(words.length ? words.map(describeWord).join('\n') : `No words${needle ? ' match' : ''} in "${deck.name}".`)
  })

  server.registerTool('update_word', {
    title: 'Edit a word',
    description: 'Change the term, translation or note of an existing word, and/or let the server (AI) generate the translation or note. Only the fields you pass are changed; pass an empty string as note to clear it. A field you pass yourself is never overwritten by generate. Get wordId from list_words. Do not guess it.',
    inputSchema: {
      wordId: idSchema.describe('Word id from list_words'),
      term: termSchema.optional().describe('New term'),
      translation: translationSchema.optional().describe('New translation'),
      note: noteSchema.optional().describe('New note; empty string clears it'),
      generate: z.enum(['note', 'translation', 'both']).optional().describe('Let the server generate this with AI, replacing the current value: the note (cognate, etymology or memory hook), the translation, or both'),
    },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true },
  }, async ({ wordId, term, translation, note, generate }) => {
    const found = await findWordWithDeck(userId, wordId)
    if (!found) return text(`There is no word with id ${wordId}. Call list_words to find it.`, true)
    const { word, deck } = found
    const changes: { term?: string, translation?: string, note?: string | null } = {
      ...(term !== undefined && { term }),
      ...(translation !== undefined && { translation }),
      ...(note !== undefined && { note: note || null }),
    }
    if (!Object.keys(changes).length && !generate) return text('Nothing to change: pass term, translation, note or generate.', true)

    // A field passed explicitly wins over generate.
    const wantNote = !!generate && generate !== 'translation' && note === undefined
    const wantTranslation = !!generate && generate !== 'note' && translation === undefined
    const notGenerated: string[] = []
    if (wantNote || wantTranslation) {
      try {
        limitAi(userId)
        const [g] = await enrichWords({
          target: deck.language,
          native: await requireNativeLanguage(userId),
          // Without a translation the AI writes one; with it, it only adds the note.
          words: [{ term: term ?? word.term, translation: wantTranslation ? undefined : (translation ?? word.translation) }],
        })
        if (wantTranslation && g?.translation) changes.translation = g.translation
        else if (wantTranslation) notGenerated.push('the AI gave no translation')
        if (wantNote && g?.note) changes.note = g.note
        else if (wantNote) notGenerated.push('the AI had no note to suggest')
      }
      catch (e) {
        return text(`Nothing was changed: the AI step failed: ${errorText(e)}`, true)
      }
    }

    const after = await updateWord(userId, word.id, changes)
    return text(`Updated word ${describeWord(after)}.${notGenerated.length ? ` Not generated: ${notGenerated.join('; ')}.` : ''}`)
  })

  server.registerTool('delete_word', {
    title: 'Delete a word',
    description: 'Permanently delete a word and its review history. Only use this when the user explicitly asks for it. Get wordId from list_words. Do not guess it.',
    inputSchema: {
      wordId: idSchema.describe('Word id from list_words'),
    },
    annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true },
  }, async ({ wordId }) => {
    const found = await findWordWithDeck(userId, wordId)
    if (!found) return text(`There is no word with id ${wordId}. Call list_words to find it.`, true)
    await deleteWord(userId, wordId)
    return text(`Deleted "${found.word.term}" (${wordId}).`)
  })

  return server
}
