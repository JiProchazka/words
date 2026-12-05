<script setup lang="ts">
import { ArrowLeftIcon } from '@lucide/vue'
import type { AnswerResult, Format, SentenceDTO, SessionItem, SessionPayload, WordDTO } from '#shared/types'
import { LADDER } from '#shared/types'

const route = useRoute()
const id = Number(route.params.id)
const more = route.query.more === '1'

interface Entry {
  uid: number
  wordId: number
  kind: 'review' | 'learn'
  /** The ladder rung the server expects for a learning word. */
  rung: Format
  /** What is actually shown (a rung may fall back, e.g. gap-fill without a sentence). */
  display: Format
  sentence: SentenceDTO | null
}

const phase = ref<'loading' | 'quiz' | 'done' | 'error'>('loading')
const errorText = ref('')
const session = ref<SessionPayload | null>(null)
const items = reactive(new Map<number, SessionItem>())
const queue = ref<Entry[]>([])
const sentenceUse = new Map<number, number>()
let uid = 0

const stats = reactive({ reviews: 0, reviewsTotal: 0, correct: 0, answered: 0, graduated: 0, batchTotal: 0, leeches: [] as string[] })

useHead({ title: () => session.value?.deck.name ?? 'Session' })

const current = computed(() => queue.value[0] ?? null)
const currentItem = computed(() => (current.value ? items.get(current.value.wordId) ?? null : null))
const pct = computed(() => {
  const total = stats.reviewsTotal + stats.batchTotal
  return total ? ((stats.reviews + stats.graduated) / total) * 100 : 0
})

function pickSentence(word: WordDTO): SentenceDTO | null {
  let best: SentenceDTO | null = null
  for (const s of word.sentences) {
    if (!best || (sentenceUse.get(s.id) ?? 0) < (sentenceUse.get(best.id) ?? 0)) best = s
  }
  return best
}

function fallback(rung: Format, item: SessionItem, sentence: SentenceDTO | null): Format {
  if (rung === 'choice' && item.distractors.length < 1) return 'recall'
  if (rung === 'cloze' && !sentence) return 'typed'
  return rung
}

function reviewFormat(item: SessionItem, sentence: SentenceDTO | null): Format {
  // Production beats recognition: mostly gap-fill, typing and whole sentences.
  const pool: Format[] = ['typed', 'typed']
  if (sentence) pool.push('cloze', 'cloze', 'cloze')
  if (item.distractors.length) pool.push('choice')
  // a whole-sentence exercise written by the AI on the spot
  pool.push('scenario', 'scenario')
  return pool[Math.floor(Math.random() * pool.length)]!
}

function makeEntry(wordId: number, kind: 'review' | 'learn'): Entry {
  const item = items.get(wordId)!
  const sentence = pickSentence(item.word)
  if (kind === 'review') {
    const display = reviewFormat(item, sentence)
    return { uid: ++uid, wordId, kind, rung: display, display, sentence: display === 'cloze' ? sentence : null }
  }
  const rung = LADDER[Math.min(item.word.stage, LADDER.length - 1)]!
  const display = fallback(rung, item, sentence)
  return { uid: ++uid, wordId, kind, rung, display, sentence: display === 'cloze' ? sentence : null }
}

async function load() {
  phase.value = 'loading'
  try {
    const data = await $fetch<SessionPayload>(`/api/decks/${id}/session`, { query: more ? { more: 1 } : {} })
    session.value = data
    items.clear()
    for (const it of [...data.reviews, ...data.batch]) items.set(it.word.id, it)
    queue.value = [
      ...shuffle(data.reviews.map(r => makeEntry(r.word.id, 'review'))),
      ...data.batch.map(b => makeEntry(b.word.id, 'learn')),
    ]
    Object.assign(stats, { reviews: 0, reviewsTotal: data.reviews.length, correct: 0, answered: 0, graduated: 0, batchTotal: data.batch.length, leeches: [] })
    phase.value = queue.value.length ? 'quiz' : 'done'
  }
  catch (e) {
    errorText.value = errorMessage(e)
    phase.value = 'error'
  }
}

function shuffle<T>(a: T[]): T[] {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!]
  }
  return a
}

let lastResult: AnswerResult | null = null
let saving: Promise<void> = Promise.resolve()

function onAnswer(correct: boolean) {
  const entry = current.value
  if (!entry) return
  stats.answered++
  if (correct) stats.correct++
  if (entry.sentence) sentenceUse.set(entry.sentence.id, (sentenceUse.get(entry.sentence.id) ?? 0) + 1)
  lastResult = null
  saving = $fetch<AnswerResult>(`/api/words/${entry.wordId}/answer`, {
    method: 'POST',
    body: { format: entry.rung, correct, sentenceId: entry.sentence?.id },
  }).then((r) => {
    lastResult = r
    items.get(entry.wordId)!.word = r.word
    if (r.newlyLeech) stats.leeches.push(r.word.term)
  }).catch(toastError)
}

async function onNext() {
  const entry = queue.value[0]
  if (!entry) return
  await saving
  queue.value = queue.value.slice(1)
  if (entry.kind === 'review') {
    stats.reviews++
  }
  else if (lastResult?.graduated) {
    stats.graduated++
  }
  else {
    // not through the ladder yet: ask again at the (possibly new) rung, after the others
    queue.value = [...queue.value, makeEntry(entry.wordId, 'learn')]
  }
  if (!queue.value.length) phase.value = 'done'
}

function onUpdated(w: WordDTO) {
  const it = items.get(w.id)
  if (it) it.word = w
}

const caption = computed(() => {
  const e = current.value
  if (!e) return ''
  if (e.kind === 'review') return 'Review'
  const stage = items.get(e.wordId)?.word.stage ?? 0
  return `New word · step ${stage + 1} of ${LADDER.length}`
})

onMounted(load)
</script>

<template>
  <div class="mx-auto max-w-xl space-y-6">
    <div class="space-y-3">
      <NuxtLink :to="`/decks/${id}`" class="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeftIcon class="size-3.5" /> {{ session?.deck.name ?? 'Back' }}
      </NuxtLink>
      <Progress v-if="phase === 'quiz'" :model-value="pct" />
      <p v-if="phase === 'quiz'" class="text-xs text-muted-foreground">
        {{ stats.reviews }} / {{ stats.reviewsTotal }} reviews · {{ stats.graduated }} / {{ stats.batchTotal }} new words through every step
      </p>
    </div>

    <div v-if="phase === 'loading'" class="space-y-3">
      <Skeleton class="h-6 w-1/2" />
      <Skeleton class="h-64 w-full" />
    </div>

    <Alert v-else-if="phase === 'error'" variant="destructive">
      <AlertDescription>{{ errorText }}</AlertDescription>
    </Alert>

    <QuizCard
      v-else-if="phase === 'quiz' && current && currentItem && session"
      :key="current.uid"
      :item="currentItem"
      :format="current.display"
      :sentence="current.sentence"
      :target-lang="session.deck.targetLang"
      :caption="caption"
      @answer="onAnswer"
      @next="onNext"
      @updated="onUpdated"
    />

    <Card v-else-if="phase === 'done' && session">
      <CardHeader>
        <CardTitle>{{ stats.answered ? 'Session done' : 'Nothing to do right now' }}</CardTitle>
        <CardDescription v-if="stats.answered">
          {{ stats.correct }} of {{ stats.answered }} answers right.
          <template v-if="stats.graduated">
            {{ stats.graduated }} new word{{ stats.graduated === 1 ? '' : 's' }} will come back for review.
          </template>
        </CardDescription>
        <CardDescription v-else>
          {{ session.plan.message }}
        </CardDescription>
      </CardHeader>
      <CardContent class="space-y-4">
        <Alert v-if="stats.leeches.length">
          <AlertDescription>
            {{ stats.leeches.join(', ') }} {{ stats.leeches.length === 1 ? 'has' : 'have' }} become a leech. Open the Leeches tab and give it a mnemonic or a sentence of your own.
          </AlertDescription>
        </Alert>
        <div class="flex flex-wrap gap-2">
          <Button as-child>
            <NuxtLink :to="`/decks/${id}`">
              Back to the deck
            </NuxtLink>
          </Button>
          <Button v-if="session.plan.newCount > 0" variant="outline" as-child>
            <a :href="`/decks/${id}/learn?more=1`">Learn another batch</a>
          </Button>
        </div>
      </CardContent>
    </Card>
  </div>
</template>
