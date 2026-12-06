<script setup lang="ts">
import { ArrowUpIcon, LoaderCircleIcon, MessageCircleDashedIcon, SparklesIcon, SquareIcon, Trash2Icon } from '@lucide/vue'
import { useChat } from '@ai-sdk/vue'
import { DefaultChatTransport } from 'ai'
import type { Scenario } from '#shared/types'

/** A side chat about one AI story. Nothing asked here changes the learner's answer or the schedule. */
const props = defineProps<{
  wordId: number
  /** Language code of the deck's target language. */
  targetLang: string
  story: Scenario
  /** The learner's answer and the teacher's feedback, once they have been checked. */
  answer?: string
  feedback?: string
}>()
const open = defineModel<boolean>('open', { default: false })

const input = ref('')
const inputEl = ref<{ $el?: HTMLTextAreaElement } | null>(null)
const contextOpen = ref(true)

const { messages, status, error, sendMessage, regenerate, stop, clearError } = useChat(() => ({
  transport: new DefaultChatTransport({
    api: `/api/words/${props.wordId}/ask`,
    // The story is read when a message goes out, so it always carries the latest answer.
    prepareSendMessagesRequest: ({ messages }) => ({
      body: {
        messages,
        story: { ...props.story, answer: props.answer, feedback: props.feedback },
      },
    }),
  }),
}))

const busy = computed(() => status.value === 'submitted' || status.value === 'streaming')
const lastMessage = computed(() => messages.value.at(-1))

/** True from the moment a message is sent until the answer starts to appear. */
const waiting = computed(() => {
  if (!busy.value) return false
  const m = lastMessage.value
  return !(m?.role === 'assistant' && m.parts.some(p => (p.type === 'text' && p.text) || p.type === 'reasoning'))
})

/** A request the server refused arrives as its JSON error body; one that failed mid-stream as plain text. */
const errorText = computed(() => {
  const message = error.value?.message
  if (!message) return ''
  try {
    return JSON.parse(message).statusMessage ?? message
  }
  catch {
    return message
  }
})

function ask(text: string) {
  const t = text.trim()
  if (!t || busy.value) return
  clearError()
  void sendMessage({ text: t })
  input.value = ''
}

function onKeydown(e: KeyboardEvent) {
  if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
    e.preventDefault()
    ask(input.value)
  }
}

function reset() {
  stop()
  messages.value = []
  clearError()
  contextOpen.value = true
}

// The story folds away once the conversation starts, to leave room for it.
watch(() => messages.value.length, (n, before) => {
  if (before === 0 && n > 0) contextOpen.value = false
})

const suggestions = computed(() => [
  messages.value.length ? 'Explain it more simply' : 'Which words here might be hard?',
  props.answer ? 'Explain the feedback on my answer' : 'Give me a hint',
])

function focusInput(e: Event) {
  e.preventDefault()
  inputEl.value?.$el?.focus()
}

onBeforeUnmount(stop)
</script>

<template>
  <TooltipProvider>
    <Dialog v-model:open="open">
      <DialogContent
        class="flex h-[min(46rem,88dvh)] flex-col gap-0 p-0 sm:max-w-xl"
        @open-auto-focus="focusInput"
        @close-auto-focus="(e: Event) => e.preventDefault()"
      >
        <DialogHeader class="gap-1 p-4 pr-12">
          <DialogTitle class="flex items-center gap-2">
            <SparklesIcon class="size-4" /> Ask about this story
          </DialogTitle>
          <DialogDescription>
            A side chat with the AI. It knows the story, and nothing you ask changes your answer.
          </DialogDescription>
        </DialogHeader>

        <div class="border-y bg-muted/30 px-4 py-2.5">
          <StoryContext
            v-model:open="contextOpen"
            :story="story"
            :disabled="busy"
            @pick="word => ask(`How do you say “${word}” in ${languageLabel(targetLang)}?`)"
          />
        </div>

        <MessageScrollerProvider auto-scroll>
          <div class="min-h-0 flex-1">
            <Empty v-if="!messages.length" class="h-full">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <MessageCircleDashedIcon />
                </EmptyMedia>
                <EmptyTitle>Is something unclear?</EmptyTitle>
                <EmptyDescription>
                  Ask about any word in the story, or tap a word above to ask how it is said. Pick a suggestion to start.
                </EmptyDescription>
              </EmptyHeader>
            </Empty>

            <MessageScroller v-else>
              <MessageScrollerViewport>
                <MessageScrollerContent :aria-busy="busy" class="gap-5 p-4">
                  <template v-for="m in messages" :key="m.id">
                    <MessageScrollerItem v-if="m.role === 'user'" :message-id="m.id" scroll-anchor>
                      <Message align="end">
                        <MessageContent>
                          <Bubble align="end" variant="muted">
                            <BubbleContent>{{ messageText(m) }}</BubbleContent>
                          </Bubble>
                        </MessageContent>
                      </Message>
                    </MessageScrollerItem>

                    <MessageScrollerItem v-else :message-id="m.id">
                      <ChatAnswer
                        :message="m"
                        :streaming="busy && m === lastMessage"
                        :can-regenerate="m === lastMessage"
                        @regenerate="regenerate()"
                      />
                    </MessageScrollerItem>
                  </template>

                  <MessageScrollerItem v-if="waiting">
                    <Trace>
                      <TraceLine status="running">
                        <TraceIcon>
                          <LoaderCircleIcon class="animate-spin" />
                        </TraceIcon>
                        <TraceTitle>Thinking</TraceTitle>
                      </TraceLine>
                    </Trace>
                  </MessageScrollerItem>
                </MessageScrollerContent>
              </MessageScrollerViewport>
              <MessageScrollerButton />
            </MessageScroller>
          </div>
        </MessageScrollerProvider>

        <div class="space-y-2 p-4 pt-2">
          <Alert v-if="error" variant="destructive" class="py-2">
            <AlertDescription class="flex items-center justify-between gap-3">
              <span>{{ errorText }}</span>
              <Button size="xs" variant="outline" class="shrink-0" @click="regenerate()">
                Try again
              </Button>
            </AlertDescription>
          </Alert>

          <div v-if="!busy" class="scrollbar-none flex scroll-fade-x gap-2 overflow-x-auto overscroll-x-contain">
            <Button v-for="s in suggestions" :key="s" variant="outline" size="sm" class="shrink-0" @click="ask(s)">
              {{ s }}
            </Button>
          </div>

          <form @submit.prevent="ask(input)">
            <InputGroup>
              <InputGroupTextarea
                ref="inputEl"
                v-model="input"
                placeholder="Ask about a word or the situation…"
                aria-label="Your question"
                class="min-h-12"
                maxlength="2000"
                @keydown="onKeydown"
              />
              <InputGroupAddon align="block-end" class="pt-1">
                <Tooltip v-if="messages.length">
                  <TooltipTrigger as-child>
                    <InputGroupButton type="button" size="icon-sm" aria-label="Clear the chat" @click="reset">
                      <Trash2Icon />
                    </InputGroupButton>
                  </TooltipTrigger>
                  <TooltipContent>Clear the chat</TooltipContent>
                </Tooltip>
                <InputGroupButton
                  v-if="busy"
                  type="button"
                  variant="default"
                  size="icon-sm"
                  class="ml-auto"
                  aria-label="Stop"
                  @click="stop()"
                >
                  <SquareIcon class="fill-current" />
                </InputGroupButton>
                <InputGroupButton
                  v-else
                  type="submit"
                  variant="default"
                  size="icon-sm"
                  class="ml-auto"
                  :disabled="!input.trim()"
                  aria-label="Send"
                >
                  <ArrowUpIcon />
                </InputGroupButton>
              </InputGroupAddon>
            </InputGroup>
          </form>
        </div>
      </DialogContent>
    </Dialog>
  </TooltipProvider>
</template>
