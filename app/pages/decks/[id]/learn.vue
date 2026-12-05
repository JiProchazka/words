<script setup lang="ts">
import { ArrowLeftIcon } from '@lucide/vue'
import type { AnswerResult, Format, SessionItem, SessionPayload, WordDTO } from '#shared/types'
import { LADDER } from '#shared/types'

const route = useRoute()
const id = Number(route.params.id)
const more = route.query.more === '1'

interface Entry {
  uid: number
  wordId: number
  kind: 'review' | 'learn'
  format: Format
}

const phase = ref<'loading' | 'quiz' | 'done' | 'error'>('loading')
const errorText = ref('')
const session = ref<SessionPayload | null>(null)
const items = reactive(new Map<number, SessionItem>())
const queue = ref<Entry[]>([])
let uid = 0

const stats = reactive({ reviews: 0, reviewsTotal: 0, correct: 0, answered: 0, graduated: 0, batchTotal: 0, leeches: [] as string[] })

useHead({ title: () => session.value?.deck.name ?? 'Session' })

const current = computed(() => queue.value[0] ?? null)
const currentItem = computed(() => (current.value ? items.get(current.value.wordId) ?? null : null))
const pct = computed(() => {
  const total = stats.reviewsTotal + stats.batchTotal
  return total ? ((stats.reviews + stats.graduated) / total) * 100 : 0
})

function makeEntry(wordId: number, kind: 'review' | 'learn'): Entry {
  // Reviews are always a whole sentence; a learning word gets the format of its current step.
  const format: Format = kind === 'review' ? 'scenario' : LADDER[Math.min(items.get(wordId)!.word.stage, LADDER.length - 1)]!
  return { uid: ++uid, wordId, kind, format }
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
  lastResult = null
  saving = $fetch<AnswerResult>(`/api/words/${entry.wordId}/answer`, {
    method: 'POST',
    body: { format: entry.format, correct },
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
      :format="current.format"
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
