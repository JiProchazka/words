<script setup lang="ts">
import { CheckIcon, XIcon } from '@lucide/vue'
import type { Format, SentenceDTO, SessionItem, WordDTO } from '#shared/types'

const props = defineProps<{
  item: SessionItem
  format: Format
  sentence: SentenceDTO | null
  targetLang: string
  /** Which learning step this is, shown as a small label. */
  caption?: string
}>()
const emit = defineEmits<{ answer: [correct: boolean], next: [], updated: [word: WordDTO] }>()

const word = computed(() => props.item.word)
/** The scenario exercise can hand over to typing when the AI is unavailable. */
const override = ref<Format | null>(null)
const fmt = computed(() => override.value ?? props.format)
const input = ref('')
const inputEl = ref<{ $el?: HTMLInputElement } | null>(null)
const answered = ref(false)
const correct = ref(false)
const accentSlip = ref(false)
const revealed = ref(false)
const pickedOption = ref<string | null>(null)
let answeredAt = 0
let revealedAt = 0

const options = computed(() => {
  const all = [word.value.translation, ...props.item.distractors]
  for (let i = all.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [all[i], all[j]] = [all[j]!, all[i]!]
  }
  return all
})

const cloze = computed(() => {
  const s = props.sentence
  if (!s) return null
  const i = s.text.toLowerCase().indexOf(s.gap.toLowerCase())
  if (i < 0) return null
  return { before: s.text.slice(0, i), after: s.text.slice(i + s.gap.length) }
})

/** What the typed answer is compared with: the form used in the sentence for cloze, else the word. */
const expected = computed(() => (props.format === 'cloze' && props.sentence ? props.sentence.gap : word.value.term))

function finish(ok: boolean) {
  if (answered.value) return
  answered.value = true
  correct.value = ok
  answeredAt = Date.now()
  emit('answer', ok)
}

function submitTyped() {
  if (answered.value || !input.value.trim()) return
  const r = checkTyped(input.value, expected.value)
  accentSlip.value = r === 'accent'
  finish(r !== 'wrong')
}

function pick(option: string) {
  if (answered.value) return
  pickedOption.value = option
  finish(option === word.value.translation)
}

onMounted(() => {
  nextTick(() => inputEl.value?.$el?.focus())
})

useEventListener(window, 'keydown', (e: KeyboardEvent) => {
  if (e.repeat) return
  const recallOpen = fmt.value === 'recall' && revealed.value && !answered.value
  if (e.key === 'Enter') {
    if (answered.value) {
      if (Date.now() - answeredAt > 250) {
        e.preventDefault()
        emit('next')
      }
    }
    else if (fmt.value === 'recall' && !revealed.value) {
      e.preventDefault()
      revealed.value = true
      revealedAt = Date.now()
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

function scenarioUnavailable() {
  override.value = 'typed'
  nextTick(() => inputEl.value?.$el?.focus())
}

const titles: Record<Format, string> = {
  scenario: 'Use it in a sentence',
  choice: 'What does this mean?',
  recall: 'Say it to yourself, then check',
  cloze: 'Fill the gap',
  typed: 'Type the word',
}
</script>

<template>
  <Card>
    <CardHeader>
      <CardDescription class="flex items-center justify-between">
        <span>{{ titles[fmt] }}</span>
        <span v-if="caption">{{ caption }}</span>
      </CardDescription>
    </CardHeader>

    <CardContent class="space-y-6">
      <!-- prompt -->
      <div v-if="fmt !== 'scenario'" class="space-y-2">
        <template v-if="fmt === 'choice'">
          <p class="text-3xl font-semibold tracking-tight">
            {{ word.term }}
          </p>
        </template>

        <template v-else-if="fmt === 'recall'">
          <p class="text-3xl font-semibold tracking-tight">
            {{ word.translation }}
          </p>
          <p class="text-sm text-muted-foreground">
            How do you say this in {{ languageLabel(targetLang) }}?
          </p>
        </template>

        <template v-else-if="fmt === 'cloze' && cloze">
          <p class="text-2xl leading-relaxed">
            {{ cloze.before }}<span class="mx-1 inline-block min-w-16 border-b-2 border-foreground/40 align-baseline">&nbsp;</span>{{ cloze.after }}
          </p>
          <p v-if="sentence?.translation" class="text-sm text-muted-foreground">
            {{ sentence.translation }}
          </p>
          <p class="text-sm text-muted-foreground">
            Meaning of the missing word: {{ word.translation }}
          </p>
        </template>

        <template v-else>
          <p class="text-3xl font-semibold tracking-tight">
            {{ word.translation }}
          </p>
          <p class="text-sm text-muted-foreground">
            Type it in {{ languageLabel(targetLang) }}.
          </p>
        </template>
      </div>

      <!-- answer area -->
      <ScenarioPractice
        v-if="fmt === 'scenario'"
        :word-id="word.id"
        :translation="word.translation"
        @result="finish"
        @unavailable="scenarioUnavailable"
      />

      <div v-else-if="fmt === 'choice'" class="grid gap-2">
        <Button
          v-for="o in options"
          :key="o"
          variant="outline"
          class="h-auto justify-start whitespace-normal py-2.5 text-left text-base"
          :class="answered && o === word.translation ? 'border-green-600 bg-green-600/10' : answered && o === pickedOption ? 'border-destructive bg-destructive/10' : ''"
          :disabled="answered"
          @click="pick(o)"
        >
          {{ o }}
        </Button>
      </div>

      <div v-else-if="fmt === 'recall'">
        <template v-if="!revealed">
          <Button @click="revealed = true; revealedAt = Date.now()">
            Show answer <kbd class="ml-1 rounded bg-primary-foreground/20 px-1 text-xs">Enter</kbd>
          </Button>
        </template>
        <template v-else>
          <div class="mb-4 flex items-center gap-3">
            <p class="text-2xl font-semibold">
              {{ word.term }}
            </p>
          </div>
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

      <form v-else class="flex gap-2" @submit.prevent="submitTyped">
        <Input
          ref="inputEl"
          v-model="input"
          class="h-10 text-base"
          autocomplete="off"
          autocapitalize="off"
          spellcheck="false"
          :disabled="answered"
        />
        <Button type="submit" size="lg" :disabled="answered || !input.trim()">
          Check
        </Button>
      </form>

      <!-- feedback -->
      <div v-if="answered" class="space-y-4 rounded-lg border p-4" :class="correct ? 'border-green-600/40 bg-green-600/5' : 'border-destructive/40 bg-destructive/5'">
        <div class="flex items-center justify-between gap-3">
          <p class="flex items-center gap-2 font-medium">
            <CheckIcon v-if="correct" class="size-4 text-green-600" />
            <XIcon v-else class="size-4 text-destructive" />
            {{ correct ? 'Correct' : 'Not quite' }}
          </p>
        </div>
        <p v-if="accentSlip" class="text-sm text-amber-700 dark:text-amber-400">
          Counted, but watch the accents: <strong>{{ expected }}</strong>
        </p>
        <p class="text-lg">
          <strong>{{ word.term }}</strong> <span class="text-muted-foreground">= {{ word.translation }}</span>
        </p>
        <p v-if="sentence && (fmt === 'cloze' || !correct)" class="text-sm text-muted-foreground">
          {{ sentence.text }}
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
