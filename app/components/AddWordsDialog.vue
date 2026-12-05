<script setup lang="ts">
import { PlusIcon, SparklesIcon } from '@lucide/vue'
import { toast } from 'vue-sonner'

const props = defineProps<{ deckId: number }>()
const emit = defineEmits<{ added: [] }>()

const open = ref(false)
const busy = ref(false)
const text = ref('')
const enrich = ref(true)

const lineCount = computed(() => text.value.split('\n').filter(l => l.trim()).length)

async function submit() {
  busy.value = true
  try {
    const res = await $fetch(`/api/decks/${props.deckId}/words`, {
      method: 'POST',
      body: { text: text.value, enrich: enrich.value },
    })
    toast.success(`Added ${res.added} word${res.added === 1 ? '' : 's'}${res.duplicates ? `, ${res.duplicates} already in the deck` : ''}`)
    if (res.aiError) toast.warning(`AI step failed: ${res.aiError}`)
    if (res.skipped.length) toast.warning(`No translation for: ${res.skipped.join(', ')}. Add "word ; translation" or fix the AI setup.`)
    if (res.added) {
      text.value = ''
      open.value = false
      emit('added')
    }
  }
  catch (e) {
    toastError(e)
  }
  finally {
    busy.value = false
  }
}
</script>

<template>
  <Dialog v-model:open="open">
    <DialogTrigger as-child>
      <Button><PlusIcon /> Add words</Button>
    </DialogTrigger>
    <DialogContent class="sm:max-w-xl">
      <DialogHeader>
        <DialogTitle>Add words</DialogTitle>
        <DialogDescription>
          One word per line. Add a translation after <code>;</code>, <code>=</code> or a tab, or leave it out and the AI fills it in.
        </DialogDescription>
      </DialogHeader>
      <form class="space-y-4" @submit.prevent="submit">
        <Textarea
          v-model="text"
          class="min-h-56 font-mono text-sm"
          placeholder="hiša ; dům&#10;mačka = kočka&#10;učiti se"
          autofocus
        />
        <label class="flex items-start gap-2 text-sm">
          <input v-model="enrich" type="checkbox" class="mt-1">
          <span>
            <span class="flex items-center gap-1 font-medium"><SparklesIcon class="size-3.5" /> Let the AI add a note and example sentences</span>
            <span class="text-muted-foreground">Sentences use easy vocabulary and give the cloze exercises something to work with. Needs OpenCode.</span>
          </span>
        </label>
        <DialogFooter>
          <Button type="submit" :disabled="busy || !lineCount">
            {{ busy ? 'Working…' : `Add ${lineCount} line${lineCount === 1 ? '' : 's'}` }}
          </Button>
        </DialogFooter>
      </form>
    </DialogContent>
  </Dialog>
</template>
