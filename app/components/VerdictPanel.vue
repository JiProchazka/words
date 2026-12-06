<script setup lang="ts">
import { CheckIcon, XIcon } from '@lucide/vue'

/** The coloured box that reports how an answer went; the details go in the default slot. */
defineProps<{ verdict: 'correct' | 'almost' | 'wrong', title: string }>()

const TONES = {
  correct: 'border-green-600/40 bg-green-600/5',
  almost: 'border-amber-500/50 bg-amber-500/5',
  wrong: 'border-destructive/40 bg-destructive/5',
}
</script>

<template>
  <div class="rounded-lg border p-4" :class="TONES[verdict]">
    <p class="flex items-center gap-2 font-medium">
      <XIcon v-if="verdict === 'wrong'" class="size-4 text-destructive" />
      <CheckIcon v-else class="size-4 text-green-600" />
      {{ title }}
    </p>
    <slot />
  </div>
</template>
