<script setup lang="ts">
import { CheckIcon, SparklesIcon } from '@lucide/vue'
import type { WordDTO } from '#shared/types'

const props = defineProps<{ word: WordDTO, compact?: boolean }>()
const emit = defineEmits<{ updated: [word: WordDTO] }>()

const mnemonicId = useId()
const mnemonic = ref(props.word.mnemonic ?? '')
watch(() => props.word.mnemonic, v => (mnemonic.value = v ?? ''))

const { busy, run } = useAction()
/** Which of the two AI buttons is working, for its label. */
const generating = ref<'mnemonic' | 'contrast' | null>(null)

async function save(request: () => Promise<WordDTO>) {
  const word = await run(request)
  if (word) emit('updated', word)
}

async function generate(kind: 'mnemonic' | 'contrast') {
  generating.value = kind
  await save(() => $fetch<WordDTO>(`/api/words/${props.word.id}/generate`, { method: 'POST', body: { kind } }))
  generating.value = null
}

const saveMnemonic = () =>
  save(() => $fetch<WordDTO>(`/api/words/${props.word.id}`, { method: 'PATCH', body: { mnemonic: mnemonic.value || null } }))

const resolve = () =>
  save(() => $fetch<WordDTO>(`/api/words/${props.word.id}/resolve-leech`, { method: 'POST' }))
</script>

<template>
  <div class="space-y-4 text-sm">
    <div v-if="!compact" class="flex items-baseline justify-between gap-3">
      <div>
        <span class="text-lg font-semibold">{{ word.term }}</span>
        <span class="ml-2 text-muted-foreground">{{ word.translation }}</span>
      </div>
      <Badge variant="outline">
        failed {{ word.failures }}×
      </Badge>
    </div>

    <div class="space-y-1.5">
      <Label :for="mnemonicId">Mnemonic</Label>
      <Textarea :id="mnemonicId" v-model="mnemonic" rows="2" maxlength="1000" placeholder="A picture or story that ties the sound to the meaning" />
      <div class="flex gap-2">
        <Button size="sm" variant="secondary" :disabled="busy" @click="generate('mnemonic')">
          <SparklesIcon /> {{ generating === 'mnemonic' ? 'Thinking…' : 'Suggest one' }}
        </Button>
        <Button size="sm" variant="outline" :disabled="busy || mnemonic === (word.mnemonic ?? '')" @click="saveMnemonic">
          Save
        </Button>
      </div>
    </div>

    <div class="space-y-1.5">
      <p class="font-medium">
        Mix-up
      </p>
      <p v-if="word.contrast" class="rounded-md bg-muted p-2">
        {{ word.contrast }}
      </p>
      <Button size="sm" variant="secondary" :disabled="busy" @click="generate('contrast')">
        <SparklesIcon /> {{ generating === 'contrast' ? 'Thinking…' : word.contrast ? 'Try another' : 'What do I confuse it with?' }}
      </Button>
    </div>

    <Button size="sm" variant="outline" :disabled="busy" @click="resolve">
      <CheckIcon /> This word is sorted, stop flagging it
    </Button>
  </div>
</template>
