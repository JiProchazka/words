<script setup lang="ts">
import { CheckIcon, MessageCircleQuestionMarkIcon, XIcon } from '@lucide/vue'
import type { WordDTO } from '#shared/types'

const props = defineProps<{
  word: WordDTO
  step: 'recall' | 'scenario'
  /** Name of the language being learned. */
  language: string
  caption?: string
}>()
const emit = defineEmits<{ answer: [correct: boolean], skip: [], next: [], updated: [word: WordDTO] }>()

const answered = ref(false)
const correct = ref(false)
const revealed = ref(false)
const chatOpen = ref(false)
const sinceAnswered = useKeyPause()
const sinceRevealed = useKeyPause()

function finish(ok: boolean) {
  if (answered.value) return
  answered.value = true
  correct.value = ok
  sinceAnswered.restart()
  emit('answer', ok)
}

function reveal() {
  revealed.value = true
  sinceRevealed.restart()
}

/** The recall answer is showing and waits for "I knew it" or "I didn't". */
const judging = () => props.step === 'recall' && revealed.value && !answered.value && sinceRevealed.over()

useCardKeys({
  Enter: () => {
    if (answered.value) {
      if (!sinceAnswered.over()) return false
      emit('next')
    }
    else if (props.step === 'recall' && !revealed.value) reveal()
    else if (judging()) finish(true)
    else return false
    return true
  },
  Escape: () => {
    if (!judging()) return false
    finish(false)
    return true
  },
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
        :language="language"
        @result="finish"
        @unavailable="emit('skip')"
      />

      <template v-else>
        <div class="space-y-2">
          <p class="text-3xl font-semibold tracking-tight">
            {{ word.translation }}
          </p>
          <p class="text-sm text-muted-foreground">
            How do you say this in {{ language }}?
          </p>
        </div>

        <div>
          <Button v-if="!revealed" @click="reveal">
            Show answer <KeyHint>Enter</KeyHint>
          </Button>
          <template v-else>
            <p class="mb-4 text-2xl font-semibold">
              {{ word.term }}
            </p>
            <div v-if="!answered" class="flex gap-2">
              <Button @click="finish(true)">
                <CheckIcon /> I knew it <KeyHint>Enter</KeyHint>
              </Button>
              <Button variant="outline" @click="finish(false)">
                <XIcon /> I didn't <KeyHint muted>Esc</KeyHint>
              </Button>
            </div>
          </template>
        </div>
      </template>

      <VerdictPanel v-if="answered" :verdict="correct ? 'correct' : 'wrong'" :title="correct ? 'Correct' : 'Not quite'" class="space-y-4">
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
          Continue <KeyHint>Enter</KeyHint>
        </Button>
      </VerdictPanel>
    </CardContent>
  </Card>
</template>
