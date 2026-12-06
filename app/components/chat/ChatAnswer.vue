<script setup lang="ts">
import { CheckIcon, CircleCheckIcon, CopyIcon, LoaderCircleIcon, RefreshCcwIcon } from '@lucide/vue'
import type { UIMessage } from 'ai'

/** One answer of the AI in a chat: its reasoning (collapsed), its text, and the actions under it. */
const props = defineProps<{
  message: UIMessage
  /** The answer is still being written. */
  streaming?: boolean
  /** Offer to answer again: only the last answer can be redone. */
  canRegenerate?: boolean
}>()
const emit = defineEmits<{ regenerate: [] }>()

/** Open state of each reasoning row, set once the person toggles it. */
const reasoningOpen = reactive<Record<number, boolean | undefined>>({})

const text = computed(() => messageText(props.message))
const { copy, copied } = useClipboard({ copiedDuring: 1500 })
</script>

<template>
  <Message>
    <MessageContent class="gap-2">
      <template v-for="(part, i) in message.parts" :key="i">
        <Trace v-if="part.type === 'reasoning' && part.text">
          <TraceCollapsible
            :open="reasoningOpen[i] ?? part.state === 'streaming'"
            @update:open="reasoningOpen[i] = $event"
          >
            <TraceCollapsibleTrigger>
              <TraceLine :status="part.state === 'streaming' ? 'running' : undefined">
                <TraceIcon>
                  <LoaderCircleIcon v-if="part.state === 'streaming'" class="animate-spin" />
                  <CircleCheckIcon v-else />
                </TraceIcon>
                <TraceTitle>{{ part.state === 'streaming' ? 'Thinking' : 'Thought' }}</TraceTitle>
              </TraceLine>
            </TraceCollapsibleTrigger>
            <TraceCollapsibleContent class="whitespace-pre-wrap">
              {{ part.text }}
            </TraceCollapsibleContent>
          </TraceCollapsible>
        </Trace>
        <ChatMarkdown v-else-if="part.type === 'text' && part.text" :value="part.text" :streaming="streaming" />
      </template>

      <MessageFooter v-if="text && !streaming" class="gap-1 px-0">
        <Tooltip>
          <TooltipTrigger as-child>
            <Button variant="ghost" size="icon-sm" aria-label="Copy" @click="copy(text)">
              <CheckIcon v-if="copied" />
              <CopyIcon v-else />
            </Button>
          </TooltipTrigger>
          <TooltipContent>{{ copied ? 'Copied' : 'Copy' }}</TooltipContent>
        </Tooltip>
        <Tooltip v-if="canRegenerate">
          <TooltipTrigger as-child>
            <Button variant="ghost" size="icon-sm" aria-label="Answer again" @click="emit('regenerate')">
              <RefreshCcwIcon />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Answer again</TooltipContent>
        </Tooltip>
      </MessageFooter>
    </MessageContent>
  </Message>
</template>
