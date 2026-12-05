<script setup lang="ts">
import { CheckIcon, SparklesIcon } from '@lucide/vue'
import type { WordDTO } from '#shared/types'

const props = defineProps<{ word: WordDTO, compact?: boolean }>()
const emit = defineEmits<{ updated: [word: WordDTO] }>()

const busy = ref<string | null>(null)
const mnemonic = ref(props.word.mnemonic ?? '')
const sentence = ref('')
watch(() => props.word.mnemonic, v => (mnemonic.value = v ?? ''))

async function run<T extends WordDTO>(key: string, fn: () => Promise<T>) {
  busy.value = key
  try {
    emit('updated', await fn())
  }
  catch (e) {
    toastError(e)
  }
  finally {
    busy.value = null
  }
}

const generate = (kind: 'mnemonic' | 'contrast' | 'sentences') =>
  run(kind, () => $fetch<WordDTO>(`/api/words/${props.word.id}/generate`, { method: 'POST', body: { kind } }))

const saveMnemonic = () =>
  run('save', () => $fetch<WordDTO>(`/api/words/${props.word.id}`, { method: 'PATCH', body: { mnemonic: mnemonic.value || null } }))

const addSentence = () =>
  run('sentence', async () => {
    const w = await $fetch<WordDTO>(`/api/words/${props.word.id}/sentences`, { method: 'POST', body: { text: sentence.value } })
    sentence.value = ''
    return w
  })

const resolve = () =>
  run('resolve', () => $fetch<WordDTO>(`/api/words/${props.word.id}/resolve-leech`, { method: 'POST' }))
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
      <Label>Mnemonic</Label>
      <Textarea v-model="mnemonic" rows="2" placeholder="A picture or story that ties the sound to the meaning" />
      <div class="flex gap-2">
        <Button size="sm" variant="secondary" :disabled="busy !== null" @click="generate('mnemonic')">
          <SparklesIcon /> {{ busy === 'mnemonic' ? 'Thinking…' : 'Suggest one' }}
        </Button>
        <Button size="sm" variant="outline" :disabled="busy !== null || mnemonic === (word.mnemonic ?? '')" @click="saveMnemonic">
          Save
        </Button>
      </div>
    </div>

    <div class="space-y-1.5">
      <Label>Mix-up</Label>
      <p v-if="word.contrast" class="rounded-md bg-muted p-2">
        {{ word.contrast }}
      </p>
      <Button size="sm" variant="secondary" :disabled="busy !== null" @click="generate('contrast')">
        <SparklesIcon /> {{ busy === 'contrast' ? 'Thinking…' : word.contrast ? 'Try another' : 'What do I confuse it with?' }}
      </Button>
    </div>

    <div class="space-y-1.5">
      <Label>Write your own sentence</Label>
      <form class="flex gap-2" @submit.prevent="addSentence">
        <Input v-model="sentence" :placeholder="`A sentence with “${word.term}”`" />
        <Button size="sm" type="submit" variant="secondary" :disabled="busy !== null || sentence.trim().length < 3">
          Add
        </Button>
      </form>
    </div>

    <Button size="sm" variant="outline" :disabled="busy !== null" @click="resolve">
      <CheckIcon /> This word is sorted, stop flagging it
    </Button>
  </div>
</template>
