<script setup lang="ts">
import type { WordDTO } from '#shared/types'

defineProps<{ word: WordDTO }>()
const emit = defineEmits<{ next: [] }>()

const shown = useKeyPause()
onMounted(shown.restart)
useCardKeys({
  Enter: () => {
    if (!shown.over()) return false
    emit('next')
    return true
  },
})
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
        Continue <KeyHint>Enter</KeyHint>
      </Button>
    </CardContent>
  </Card>
</template>
