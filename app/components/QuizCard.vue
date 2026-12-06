<script setup lang="ts">
import { CheckIcon, MessageCircleQuestionMarkIcon, XIcon } from '@lucide/vue'
import type { WordDTO } from '#shared/types'

const props = defineProps<{
  word: WordDTO
  step: 'recall' | 'scenario'
  targetLang: string
  caption?: string
}>()
const emit = defineEmits<{ answer: [correct: boolean], skip: [], next: [], updated: [word: WordDTO] }>()

const answered = ref(false)
const correct = ref(false)
const revealed = ref(false)
const chatOpen = ref(false)
let answeredAt = 0
let revealedAt = 0

function finish(ok: boolean) {
  if (answered.value) return
  answered.value = true
  correct.value = ok
  answeredAt = Date.now()
  emit('answer', ok)
}

function reveal() {
  revealed.value = true
  revealedAt = Date.now()
}

useEventListener(window, 'keydown', (e: KeyboardEvent) => {
  if (e.repeat) return
  // Typing in a dialog (the story's side chat) must not answer or skip the card behind it.
  if ((e.target as HTMLElement | null)?.closest?.('[role="dialog"]')) return
  const recallOpen = props.step === 'recall' && revealed.value && !answered.value
  if (e.key === 'Enter') {
    if (answered.value) {
      if (Date.now() - answeredAt > 250) {
        e.preventDefault()
        emit('next')
      }
    }
    else if (props.step === 'recall' && !revealed.value) {
      e.preventDefault()
      reveal()
    }
    else if (recallOpen && Date.now() - revealedAt > 250) {
      e.preventDefault()
      finish(true)
    }
  }
  else if (e.key === 'Escape' && recallOpen && Date.now() - revealedAt > 250) {
    e.preventDefault()
    finish(false)
  }
})
</script>

<template>
  <Card>
    <CardHeader>
      <CardDescription class="flex items-center justify-between">
        <span>{{ step === 'recall' ? 'Say it to yourself, then check' : 'Use it in a sentence' }}</span>
        <Button v-if="step === 'scenario'" size="xs" variant="outline" @click="chatOpen = true">
          <MessageCircleQuestionMarkIcon /> Ask the AI
        </Button>
        <span v-else-if="caption">{{ caption }}</span>
      </CardDescription>
    </CardHeader>

    <CardContent class="space-y-6">
      <ScenarioPractice
        v-if="step === 'scenario'"
        v-model:chat-open="chatOpen"
        :word-id="word.id"
        :translation="word.translation"
        :target-lang="targetLang"
        @result="finish"
        @unavailable="emit('skip')"
      />

      <template v-else>
        <div class="space-y-2">
          <p class="text-3xl font-semibold tracking-tight">
            {{ word.translation }}
          </p>
          <p class="text-sm text-muted-foreground">
            How do you say this in {{ languageLabel(targetLang) }}?
          </p>
        </div>

        <div>
          <Button v-if="!revealed" @click="reveal">
            Show answer <kbd class="ml-1 rounded bg-primary-foreground/20 px-1 text-xs">Enter</kbd>
          </Button>
          <template v-else>
            <p class="mb-4 text-2xl font-semibold">
              {{ word.term }}
            </p>
            <div v-if="!answered" class="flex gap-2">
              <Button @click="finish(true)">
                <CheckIcon /> I knew it <kbd class="ml-1 rounded bg-primary-foreground/20 px-1 text-xs">Enter</kbd>
              </Button>
              <Button variant="outline" @click="finish(false)">
                <XIcon /> I didn't <kbd class="ml-1 rounded bg-muted px-1 text-xs">Esc</kbd>
              </Button>
            </div>
          </template>
        </div>
      </template>

      <div v-if="answered" class="space-y-4 rounded-lg border p-4" :class="correct ? 'border-green-600/40 bg-green-600/5' : 'border-destructive/40 bg-destructive/5'">
        <p class="flex items-center gap-2 font-medium">
          <CheckIcon v-if="correct" class="size-4 text-green-600" />
          <XIcon v-else class="size-4 text-destructive" />
          {{ correct ? 'Correct' : 'Not quite' }}
        </p>
        <p class="text-lg">
          <strong>{{ word.term }}</strong> <span class="text-muted-foreground">= {{ word.translation }}</span>
        </p>
        <p v-if="word.note" class="text-sm">
          {{ word.note }}
        </p>
        <template v-if="!correct">
          <p v-if="word.mnemonic" class="text-sm">
            <span class="font-medium">Mnemonic:</span> {{ word.mnemonic }}
          </p>
          <p v-if="word.contrast" class="text-sm">
            <span class="font-medium">Don't mix it up:</span> {{ word.contrast }}
          </p>
          <div v-if="word.leech" class="space-y-2 border-t pt-3">
            <p class="text-sm font-medium">
              This word keeps slipping. Try a different angle:
            </p>
            <LeechPanel :word="word" compact @updated="w => emit('updated', w)" />
          </div>
        </template>
        <Button @click="emit('next')">
          Continue <kbd class="ml-1 rounded bg-primary-foreground/20 px-1 text-xs">Enter</kbd>
        </Button>
      </div>
    </CardContent>
  </Card>
</template>
