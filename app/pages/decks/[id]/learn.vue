<script setup lang="ts">
import type { ReviewResult, SessionPayload, WordDTO } from '#shared/types'
import { planSession, type PlannedStep } from '#shared/utils/sessionOrder'

definePageMeta({ validate: route => /^\d+$/.test(String(route.params.id)) })

const id = Number(useRoute().params.id)

const phase = ref<'loading' | 'quiz' | 'done' | 'error'>('loading')
const errorText = ref('')
const session = ref<SessionPayload | null>(null)
const words = reactive(new Map<number, WordDTO>())
const order = ref<PlannedStep[]>([])
const position = ref(0)

/** What each word has scored so far; sent to the server once the word has had both exercises. */
const results = new Map<number, { recall?: boolean, scenario?: boolean | null }>()
const stats = reactive({ correct: 0, answered: 0, leeches: [] as string[] })

useHead({ title: () => session.value?.deck.name ?? 'Session' })

const current = computed(() => order.value[position.value] ?? null)
const currentWord = computed(() => (current.value ? words.get(current.value.wordId) ?? null : null))
/** The card on screen, counted from 1: the last card is N / N, and the closing card is not counted. */
const cardNumber = computed(() => position.value + 1)
const pct = computed(() => (order.value.length ? (cardNumber.value / order.value.length) * 100 : 0))
const caption = computed(() => (currentWord.value?.isNew ? 'New word' : 'Review'))

// Enter leaves the finished session, but not the same Enter that finished the last card.
const sinceDone = useKeyPause()
watch(phase, (p) => {
  if (p === 'done') sinceDone.restart()
})
useCardKeys({
  Enter: () => {
    if (phase.value !== 'done' || !sinceDone.over()) return false
    void navigateTo(`/decks/${id}`)
    return true
  },
})

async function load() {
  phase.value = 'loading'
  try {
    const data = await $fetch<SessionPayload>(`/api/decks/${id}/session`)
    session.value = data
    words.clear()
    for (const w of data.words) words.set(w.id, w)
    order.value = planSession(data.words)
    position.value = 0
    results.clear()
    Object.assign(stats, { correct: 0, answered: 0, leeches: [] })
    phase.value = order.value.length ? 'quiz' : 'done'
  }
  catch (e) {
    errorText.value = errorMessage(e)
    phase.value = 'error'
  }
}

let saving: Promise<void> = Promise.resolve()

function submit(wordId: number) {
  const r = results.get(wordId)!
  saving = $fetch<ReviewResult>(`/api/words/${wordId}/review`, {
    method: 'POST',
    body: { recall: r.recall ?? false, scenario: r.scenario ?? null },
  }).then((res) => {
    words.set(wordId, res.word)
    if (res.newlyLeech) stats.leeches.push(res.word.term)
  }).catch(toastError)
}

function onAnswer(correct: boolean) {
  const step = current.value
  if (!step) return
  stats.answered++
  if (correct) stats.correct++
  const r = results.get(step.wordId) ?? {}
  results.set(step.wordId, r)
  if (step.step === 'recall') {
    r.recall = correct
  }
  else {
    r.scenario = correct
    submit(step.wordId)
  }
}

/** The AI could not write or judge the scenario: the word is scheduled on its recall alone. */
function onSkip() {
  const step = current.value
  if (!step) return
  const r = results.get(step.wordId) ?? {}
  results.set(step.wordId, r)
  r.scenario = null
  submit(step.wordId)
  void onNext()
}

async function onNext() {
  await saving
  position.value++
  if (position.value >= order.value.length) phase.value = 'done'
}

function onUpdated(w: WordDTO) {
  words.set(w.id, w)
}

onMounted(load)
</script>

<template>
  <div class="mx-auto max-w-xl space-y-6">
    <div class="space-y-3">
      <BackLink :to="`/decks/${id}`">
        {{ session?.deck.name ?? 'Back' }}
      </BackLink>
      <Progress v-if="phase === 'quiz'" :model-value="pct" />
      <p v-if="phase === 'quiz'" class="text-xs text-muted-foreground">
        {{ cardNumber }} / {{ order.length }}
      </p>
    </div>

    <div v-if="phase === 'loading'" class="space-y-3">
      <Skeleton class="h-6 w-1/2" />
      <Skeleton class="h-64 w-full" />
    </div>

    <Alert v-else-if="phase === 'error'" variant="destructive">
      <AlertDescription>{{ errorText }}</AlertDescription>
    </Alert>

    <template v-else-if="phase === 'quiz' && current && currentWord && session">
      <IntroCard
        v-if="current.step === 'intro'"
        :key="`${current.wordId}-intro`"
        :word="currentWord"
        @next="onNext"
      />
      <QuizCard
        v-else
        :key="`${current.wordId}-${current.step}`"
        :word="currentWord"
        :step="current.step"
        :language="session.deck.language"
        :caption="caption"
        @answer="onAnswer"
        @skip="onSkip"
        @next="onNext"
        @updated="onUpdated"
      />
    </template>

    <Card v-else-if="phase === 'done' && session">
      <CardHeader>
        <CardTitle>{{ stats.answered ? 'Session done' : 'Nothing to do right now' }}</CardTitle>
        <CardDescription v-if="stats.answered">
          {{ stats.correct }} of {{ stats.answered }} answers right.
        </CardDescription>
        <CardDescription v-else>
          Nothing is due and there are no new words. Come back when something is due.
        </CardDescription>
      </CardHeader>
      <CardContent class="space-y-4">
        <Alert v-if="stats.leeches.length">
          <AlertDescription>
            {{ stats.leeches.join(', ') }} {{ stats.leeches.length === 1 ? 'has' : 'have' }} become a leech. Open the Leeches tab and give it a mnemonic.
          </AlertDescription>
        </Alert>
        <Button as-child>
          <NuxtLink :to="`/decks/${id}`">
            Back to the deck <KeyHint>Enter</KeyHint>
          </NuxtLink>
        </Button>
      </CardContent>
    </Card>
  </div>
</template>
