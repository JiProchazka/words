<script setup lang="ts">
import { BookOpenIcon } from '@lucide/vue'
import type { Scenario } from '#shared/types'

/** The story the side chat is about, folded away once the conversation starts. Each word can be tapped. */
const props = defineProps<{ story: Scenario, disabled?: boolean }>()
const emit = defineEmits<{ pick: [word: string] }>()
const open = defineModel<boolean>('open', { default: true })

/** Splits a text into words and the gaps between them; the odd entries are the words. */
function tokens(text: string) {
  return text.split(/([\p{L}\p{N}][\p{L}\p{N}'’-]*)/u).map((t, i) => ({ text: t, word: i % 2 === 1 }))
}

const paragraphs = computed(() => [
  { key: 'situation', tokens: tokens(props.story.situation) },
  { key: 'question', tokens: tokens(props.story.question) },
])
</script>

<template>
  <Trace>
    <TraceCollapsible v-model:open="open">
      <TraceCollapsibleTrigger>
        <TraceLine>
          <TraceIcon>
            <BookOpenIcon />
          </TraceIcon>
          <TraceTitle>The story</TraceTitle>
          <TraceDescription>tap a word to ask how to say it</TraceDescription>
        </TraceLine>
      </TraceCollapsibleTrigger>
      <TraceCollapsibleContent class="space-y-2 text-sm text-foreground">
        <p v-for="p in paragraphs" :key="p.key" :class="p.key === 'question' && 'font-medium'">
          <template v-for="(t, i) in p.tokens" :key="i">
            <button
              v-if="t.word"
              type="button"
              :disabled="disabled"
              class="rounded-sm underline decoration-muted-foreground/50 decoration-dotted underline-offset-4 outline-none hover:bg-accent hover:text-accent-foreground focus-visible:ring-2 focus-visible:ring-ring/50 disabled:pointer-events-none"
              @click="emit('pick', t.text)"
            >{{ t.text }}</button>
            <template v-else>{{ t.text }}</template>
          </template>
        </p>
      </TraceCollapsibleContent>
    </TraceCollapsible>
  </Trace>
</template>
