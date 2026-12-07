<script setup lang="ts">
import { CheckIcon, LightbulbIcon, XIcon } from '@lucide/vue'

/**
 * The coloured box that reports how an answer went; the details go in the default slot.
 * `solution` is the neutral box shown when the learner asked to be shown the answer.
 */
defineProps<{ verdict: 'correct' | 'almost' | 'wrong' | 'solution', title: string }>()

const TONES = {
  correct: 'border-green-600/40 bg-green-600/5',
  almost: 'border-amber-500/50 bg-amber-500/5',
  wrong: 'border-destructive/40 bg-destructive/5',
  solution: 'bg-muted/40',
}
</script>

<template>
  <div class="rounded-lg border p-4" :class="TONES[verdict]">
    <p class="flex items-center gap-2 font-medium">
      <XIcon v-if="verdict === 'wrong'" class="size-4 text-destructive" />
      <LightbulbIcon v-else-if="verdict === 'solution'" class="size-4 text-amber-500" />
      <CheckIcon v-else class="size-4 text-green-600" />
      {{ title }}
    </p>
    <slot />
  </div>
</template>
