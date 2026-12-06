<script setup lang="ts">
import type { WordDTO } from '#shared/types'

const props = defineProps<{ word: WordDTO | null }>()
const emit = defineEmits<{ close: [], changed: [] }>()

const open = computed({
  get: () => props.word !== null,
  set: (v) => { if (!v) emit('close') },
})

const form = reactive({ term: '', translation: '', note: '' })
watch(() => props.word, (w) => {
  if (w) Object.assign(form, { term: w.term, translation: w.translation, note: w.note ?? '' })
}, { immediate: true })

const { busy, run } = useAction()

const save = () => run(async () => {
  if (!props.word) return
  await $fetch(`/api/words/${props.word.id}`, {
    method: 'PATCH',
    body: { term: form.term, translation: form.translation, note: form.note || null },
  })
  emit('changed')
  emit('close')
})
</script>

<template>
  <Dialog v-model:open="open">
    <DialogContent v-if="word" class="sm:max-w-xl">
      <DialogHeader>
        <DialogTitle>{{ word.term }}</DialogTitle>
        <DialogDescription>
          {{ word.isNew ? 'New' : 'Learned' }}
          <template v-if="word.failures">
            · failed {{ word.failures }}×
          </template>
        </DialogDescription>
      </DialogHeader>

      <form class="space-y-3" @submit.prevent="save">
        <div class="grid grid-cols-2 gap-3">
          <div class="space-y-1.5">
            <Label for="word-term">Word</Label>
            <Input id="word-term" v-model="form.term" maxlength="200" required />
          </div>
          <div class="space-y-1.5">
            <Label for="word-translation">Translation</Label>
            <Input id="word-translation" v-model="form.translation" maxlength="200" required />
          </div>
        </div>
        <div class="space-y-1.5">
          <Label for="word-note">Note</Label>
          <Input id="word-note" v-model="form.note" maxlength="1000" placeholder="Cognates, etymology, a hook" />
        </div>
        <Button type="submit" size="sm" :disabled="busy">
          Save
        </Button>
      </form>
    </DialogContent>
  </Dialog>
</template>
