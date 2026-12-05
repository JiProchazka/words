import { and, eq, ne } from 'drizzle-orm'
import { z } from 'zod'
import { levenshtein } from '#shared/utils/text'

const Body = z.object({
  kind: z.enum(['sentences', 'mnemonic', 'contrast']),
})

export default defineEventHandler(async (event) => {
  const id = paramId(event)
  const { kind } = await readValidatedBody(event, Body.parse)
  const word = await loadWord(id)
  if (!word) throw createError({ statusCode: 404, statusMessage: 'Word not found' })
  const deck = await getDeckOr404(word.deckId)
  const db = useDB()
  const target = languageLabel(deck.targetLang)
  const native = languageLabel(deck.nativeLang)
  const system = `You are a vocabulary coach for a ${native} speaker learning ${target}.`

  const others = await db.select().from(tables.words)
    .where(and(eq(tables.words.deckId, deck.id), ne(tables.words.id, id)))

  if (kind === 'sentences') {
    const known = others.filter(o => o.stage >= GRADUATED).map(o => o.term)
    const [g] = await enrichWords({
      target, native, known, sentenceCount: 3,
      words: [{ term: word.term, translation: word.translation }],
    })
    for (const s of g?.sentences ?? []) {
      if (!s.text || !s.gap || !s.text.toLowerCase().includes(s.gap.toLowerCase())) continue
      await db.insert(tables.sentences).values({
        wordId: id, text: s.text, gap: s.gap, translation: s.translation ?? null, source: 'ai',
      })
    }
  }

  if (kind === 'mnemonic') {
    const res = await askJson<{ mnemonic: string }>(system, `Write a vivid, short mnemonic in ${native} that links how the ${target} word "${word.term}" sounds or looks to its meaning "${word.translation}". Two sentences at most. Return {"mnemonic": "..."}.`)
    if (res.mnemonic) await db.update(tables.words).set({ mnemonic: res.mnemonic }).where(eq(tables.words.id, id))
  }

  if (kind === 'contrast') {
    const near = others
      .map(o => ({ o, d: levenshtein(o.term.toLowerCase(), word.term.toLowerCase()) }))
      .sort((a, b) => a.d - b.d).slice(0, 12).map(x => `${x.o.term} = ${x.o.translation}`)
    const res = await askJson<{ confusedWith: string, contrast: string }>(system, `The learner keeps failing the ${target} word "${word.term}" (= ${word.translation}). From this list pick the word they most likely confuse it with (by sound, spelling or meaning), or use a different word you think is the likely culprit:
${near.join('\n')}
Then explain in ${native}, in at most three short sentences, how to tell the two apart. Return {"confusedWith": "...", "contrast": "..."}.`)
    if (res.contrast) {
      await db.update(tables.words).set({ contrast: `${res.confusedWith}: ${res.contrast}` }).where(eq(tables.words.id, id))
    }
  }

  return loadWord(id)
})
