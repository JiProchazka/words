<script setup lang="ts">
import { Markdown } from '@comark/vue'

defineProps<{ value: string, streaming?: boolean }>()
</script>

<template>
  <div class="chat-prose">
    <!-- Markdown parses in an async setup(), which needs a Suspense boundary of its own. -->
    <Suspense>
      <Markdown :value="value" :streaming="streaming" />
    </Suspense>
  </div>
</template>
