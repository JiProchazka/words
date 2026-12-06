<script setup lang="ts">
import { ArrowLeftIcon } from '@lucide/vue'

defineProps<{ to: string }>()
</script>

<template>
  <NuxtLink :to="to" class="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
    <ArrowLeftIcon class="size-3.5" /> <slot />
  </NuxtLink>
</template>
