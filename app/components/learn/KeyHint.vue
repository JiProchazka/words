<script setup lang="ts">
/** The key that triggers a button, shown inside it. `muted` is for buttons that are not filled. */
defineProps<{ muted?: boolean }>()
</script>

<template>
  <kbd class="ml-1 rounded px-1 text-xs" :class="muted ? 'bg-muted' : 'bg-primary-foreground/20'">
    <slot />
  </kbd>
</template>
