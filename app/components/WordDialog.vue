<script setup lang="ts">
import type { WordDTO } from '#shared/types'

const props = defineProps<{ word: WordDTO | null }>()
const emit = defineEmits<{ close: [], changed: [] }>()

const open = computed({
  get: () => props.word !== null,
  set: (v) => { if (!v) emit('close') },
})

const local = ref<WordDTO | null>(null)
const busy = ref(false)
const form = reactive({ term: '', translation: '', note: '' })

watch(() => props.word, (w) => {
  local.value = w
  if (w) Object.assign(form, { term: w.term, translation: w.translation, note: w.note ?? '' })
}, { immediate: true })

async function save() {
  if (!local.value) return
  busy.value = true
  try {
    local.value = await $fetch<WordDTO>(`/api/words/${local.value.id}`, {
      method: 'PATCH',
      body: { term: form.term, translation: form.translation, note: form.note || null },
    })
    emit('changed')
    emit('close')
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
    <DialogContent v-if="local" class="sm:max-w-xl">
      <DialogHeader>
        <DialogTitle>{{ local.term }}</DialogTitle>
        <DialogDescription>
          {{ local.graduated ? 'Learned' : local.introducedAt ? `Learning, step ${local.stage + 1} of ${LADDER.length}` : 'Not started' }}
          <template v-if="local.failures">
            · failed {{ local.failures }}×
          </template>
        </DialogDescription>
      </DialogHeader>

      <form class="space-y-3" @submit.prevent="save">
        <div class="grid grid-cols-2 gap-3">
          <div class="space-y-1.5">
            <Label>Word</Label>
            <Input v-model="form.term" />
          </div>
          <div class="space-y-1.5">
            <Label>Translation</Label>
            <Input v-model="form.translation" />
          </div>
        </div>
        <div class="space-y-1.5">
          <Label>Note</Label>
          <Input v-model="form.note" placeholder="Cognates, etymology, a hook" />
        </div>
        <Button type="submit" size="sm" :disabled="busy">
          Save
        </Button>
      </form>
    </DialogContent>
  </Dialog>
</template>
