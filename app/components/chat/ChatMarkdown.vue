<script setup lang="ts">
import { Markdown } from '@comark/vue'
import security from '@comark/vue/plugins/security'

defineProps<{ value: string, streaming?: boolean }>()

/**
 * The text comes from a language model, so it is rendered as plain markdown only. Without the default
 * plugins raw HTML and component syntax stay text, and images are dropped: a model that was talked into
 * it could otherwise run a script here or leak the conversation through an image URL.
 */
const options = { registerDefaultPlugins: false }
const plugins = [security({ blockedTags: ['img', 'script', 'style', 'iframe', 'object', 'embed'] })]
</script>

<template>
  <div class="chat-prose">
    <!-- Markdown parses in an async setup(), which needs a Suspense boundary of its own. -->
    <Suspense>
      <Markdown :value="value" :streaming="streaming" :options="options" :plugins="plugins" />
    </Suspense>
  </div>
</template>
