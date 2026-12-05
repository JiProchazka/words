<script setup lang="ts">
import type { WordDTO } from '#shared/types'

defineProps<{ word: WordDTO }>()
const emit = defineEmits<{ next: [] }>()

let shownAt = Date.now()
useEventListener(window, 'keydown', (e: KeyboardEvent) => {
  if (e.key === 'Enter' && !e.repeat && Date.now() - shownAt > 250) {
    e.preventDefault()
    emit('next')
  }
})
onMounted(() => { shownAt = Date.now() })
</script>

<template>
  <Card>
    <CardHeader>
      <CardDescription>
        New word. You will be asked about it a little later.
      </CardDescription>
    </CardHeader>
    <CardContent class="space-y-5">
      <div class="space-y-1">
        <p class="text-3xl font-semibold tracking-tight">
          {{ word.term }}
        </p>
        <p class="text-xl text-muted-foreground">
          {{ word.translation }}
        </p>
      </div>
      <p v-if="word.note" class="text-sm">
        {{ word.note }}
      </p>
      <Button @click="emit('next')">
        Continue <kbd class="ml-1 rounded bg-primary-foreground/20 px-1 text-xs">Enter</kbd>
      </Button>
    </CardContent>
  </Card>
</template>
