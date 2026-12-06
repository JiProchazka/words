<script setup lang="ts">
import {
  ArrowUpIcon,
  BookOpenIcon,
  CheckIcon,
  CircleCheckIcon,
  CopyIcon,
  LoaderCircleIcon,
  MessageCircleDashedIcon,
  RefreshCcwIcon,
  SparklesIcon,
  SquareIcon,
  Trash2Icon,
} from '@lucide/vue'
import { useChat } from '@ai-sdk/vue'
import { DefaultChatTransport, type UIMessage } from 'ai'

const props = defineProps<{
  wordId: number
  /** Language code of the deck's target language. */
  targetLang: string
  story: { situation: string, question: string }
  /** The learner's answer and the teacher's feedback, once they have been checked. */
  answer?: string
  feedback?: string
}>()
const open = defineModel<boolean>('open', { default: false })

const input = ref('')
const inputEl = ref<{ $el?: HTMLTextAreaElement } | null>(null)
const contextOpen = ref(true)
/** Open state of each reasoning row, set once the person toggles it. */
const reasoningOpen = reactive<Record<string, boolean | undefined>>({})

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

function textOf(m: UIMessage) {
  return m.parts.map(p => (p.type === 'text' ? p.text : '')).join('')
}

/** True from the moment a message is sent until the answer starts to appear. */
const waiting = computed(() => {
  if (!busy.value) return false
  const m = lastMessage.value
  return !(m?.role === 'assistant' && m.parts.some(p => (p.type === 'text' && p.text) || p.type === 'reasoning'))
})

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

const suggestions = computed(() => {
  if (!messages.value.length) {
    return [
      'Which words here might be hard?',
      props.answer ? 'Explain the feedback on my answer' : 'Give me a hint',
    ]
  }
  return [
    'Explain it more simply',
    props.answer ? 'Explain the feedback on my answer' : 'Give me a hint',
  ]
})

/** Splits a text into words, so each one can be tapped to ask about it. */
function tokens(text: string) {
  return text.split(/([\p{L}\p{N}][\p{L}\p{N}'’-]*)/u).map((t, i) => ({ text: t, word: i % 2 === 1 }))
}

const { copy, copied } = useClipboard({ copiedDuring: 1500 })
const copiedId = ref('')
function copyMessage(m: UIMessage) {
  copiedId.value = m.id
  void copy(textOf(m))
}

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

      <!-- The context the AI was given. Tap a word to ask how to say it. -->
      <div class="border-y bg-muted/30 px-4 py-2.5">
        <Trace>
          <TraceCollapsible v-model:open="contextOpen">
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
              <p v-for="(text, key) in { situation: story.situation, question: story.question }" :key="key" :class="key === 'question' && 'font-medium'">
                <template v-for="(t, i) in tokens(text)" :key="i">
                  <button
                    v-if="t.word"
                    type="button"
                    :disabled="busy"
                    class="rounded-sm underline decoration-muted-foreground/50 decoration-dotted underline-offset-4 outline-none hover:bg-accent hover:text-accent-foreground focus-visible:ring-2 focus-visible:ring-ring/50 disabled:pointer-events-none"
                    @click="ask(`How do you say “${t.text}” in ${languageLabel(targetLang)}?`)"
                  >{{ t.text }}</button>
                  <template v-else>{{ t.text }}</template>
                </template>
              </p>
            </TraceCollapsibleContent>
          </TraceCollapsible>
        </Trace>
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
                          <BubbleContent>{{ textOf(m) }}</BubbleContent>
                        </Bubble>
                      </MessageContent>
                    </Message>
                  </MessageScrollerItem>

                  <MessageScrollerItem v-else :message-id="m.id">
                    <Message>
                      <MessageContent class="gap-2">
                        <template v-for="(part, i) in m.parts" :key="i">
                          <Trace v-if="part.type === 'reasoning' && part.text">
                            <TraceCollapsible
                              :open="reasoningOpen[`${m.id}-${i}`] ?? part.state === 'streaming'"
                              @update:open="reasoningOpen[`${m.id}-${i}`] = $event"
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
                          <ChatMarkdown
                            v-else-if="part.type === 'text' && part.text"
                            :value="part.text"
                            :streaming="busy && m === lastMessage"
                          />
                        </template>

                        <MessageFooter v-if="textOf(m) && !(busy && m === lastMessage)" class="gap-1 px-0">
                          <Tooltip>
                            <TooltipTrigger as-child>
                              <Button variant="ghost" size="icon-sm" aria-label="Copy" @click="copyMessage(m)">
                                <CheckIcon v-if="copied && copiedId === m.id" />
                                <CopyIcon v-else />
                              </Button>
                            </TooltipTrigger>
                            <TooltipContent>{{ copied && copiedId === m.id ? 'Copied' : 'Copy' }}</TooltipContent>
                          </Tooltip>
                          <Tooltip v-if="m === lastMessage">
                            <TooltipTrigger as-child>
                              <Button variant="ghost" size="icon-sm" aria-label="Answer again" @click="regenerate()">
                                <RefreshCcwIcon />
                              </Button>
                            </TooltipTrigger>
                            <TooltipContent>Answer again</TooltipContent>
                          </Tooltip>
                        </MessageFooter>
                      </MessageContent>
                    </Message>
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
            <Button
              size="xs"
              variant="outline"
              class="shrink-0"
              @click="regenerate()"
            >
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
