<script setup lang="ts">
import { SparklesIcon } from '@lucide/vue'
import type { Scenario, ScenarioEvaluation } from '#shared/types'

/** `language` is the name of the language being learned. */
const props = defineProps<{ wordId: number, translation: string, language: string }>()
const emit = defineEmits<{ result: [correct: boolean], unavailable: [] }>()

const state = ref<'loading' | 'ready' | 'checking' | 'done' | 'error'>('loading')
const errorText = ref('')
const scenario = ref<Scenario | null>(null)
const answer = ref('')
const evaluation = ref<ScenarioEvaluation | null>(null)
const inputEl = ref<{ $el?: HTMLInputElement } | null>(null)
/** Open state of the side chat; the card header holds the button that opens it. */
const chatOpen = defineModel<boolean>('chatOpen', { default: false })

const VERDICT_TITLES = { correct: 'Correct', almost: 'Almost', wrong: 'Not yet' }

/** What the side chat is told about the answer, once it has been checked. */
const checked = computed(() => {
  const e = evaluation.value
  if (!e) return {}
  return { answer: answer.value, feedback: [e.feedback, e.corrected && `Corrected: ${e.corrected}`].filter(Boolean).join(' ') }
})

// Esc opens the side chat. (Inside the open chat, Esc belongs to the dialog and closes it.)
useCardKeys({
  Escape: () => {
    if (chatOpen.value || !scenario.value) return false
    chatOpen.value = true
    return true
  },
})

// The header button can be pressed before the story exists; there is nothing to ask about yet.
watch(chatOpen, (open) => {
  if (open && !scenario.value) chatOpen.value = false
})

async function load() {
  state.value = 'loading'
  try {
    scenario.value = await $fetch<Scenario>(`/api/words/${props.wordId}/scenario`, { method: 'POST' })
    state.value = 'ready'
    await nextTick()
    inputEl.value?.$el?.focus()
  }
  catch (e) {
    errorText.value = errorMessage(e)
    state.value = 'error'
  }
}

async function check() {
  if (!scenario.value || !answer.value.trim() || state.value !== 'ready') return
  state.value = 'checking'
  try {
    evaluation.value = await $fetch<ScenarioEvaluation>(`/api/words/${props.wordId}/evaluate`, {
      method: 'POST',
      body: { ...scenario.value, answer: answer.value },
    })
    state.value = 'done'
    emit('result', evaluation.value.correct)
  }
  catch (e) {
    toastError(e)
    state.value = 'ready'
  }
}

onMounted(load)
</script>

<template>
  <div class="space-y-4">
    <div v-if="state === 'loading'" class="space-y-2">
      <p class="flex items-center gap-2 text-sm text-muted-foreground">
        <SparklesIcon class="size-4 animate-pulse" /> Writing a situation…
      </p>
      <Skeleton class="h-5 w-3/4" />
      <Skeleton class="h-5 w-1/2" />
    </div>

    <div v-else-if="state === 'error'" class="space-y-3">
      <p class="text-sm text-destructive">
        {{ errorText }}
      </p>
      <div class="flex gap-2">
        <Button size="sm" variant="outline" @click="load">
          Try again
        </Button>
        <Button size="sm" variant="ghost" @click="emit('unavailable')">
          Practise another way
        </Button>
      </div>
    </div>

    <template v-else-if="scenario">
      <div class="space-y-2">
        <p class="text-sm text-muted-foreground">
          Word: <strong class="text-foreground">{{ translation }}</strong>
        </p>
        <p class="text-sm leading-relaxed">
          {{ scenario.situation }}
        </p>
        <p class="text-sm font-medium leading-relaxed">
          {{ scenario.question }}
        </p>
      </div>

      <form class="flex gap-2" @submit.prevent="check">
        <Input
          ref="inputEl"
          v-model="answer"
          class="h-10 text-base"
          autocomplete="off"
          spellcheck="false"
          maxlength="500"
          placeholder="Write a whole sentence"
          aria-label="Your answer"
          :disabled="state !== 'ready'"
        />
        <Button type="submit" size="lg" :disabled="state !== 'ready' || !answer.trim()">
          <Spinner v-if="state === 'checking'" />
          {{ state === 'checking' ? 'Checking…' : 'Check' }}
        </Button>
      </form>

      <VerdictPanel v-if="evaluation" :verdict="evaluation.verdict" :title="VERDICT_TITLES[evaluation.verdict]" class="space-y-2 text-sm">
        <p>{{ evaluation.feedback }}</p>
        <p v-if="evaluation.corrected">
          <span class="text-muted-foreground">Corrected:</span> {{ evaluation.corrected }}
        </p>
        <p v-if="evaluation.modelAnswer">
          <span class="text-muted-foreground">Example:</span> {{ evaluation.modelAnswer }}
        </p>
      </VerdictPanel>

      <StoryChat
        v-model:open="chatOpen"
        :word-id="wordId"
        :language="language"
        :story="scenario"
        v-bind="checked"
      />
    </template>
  </div>
</template>
