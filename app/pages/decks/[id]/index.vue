<script setup lang="ts">
import { ArrowLeftIcon, FlameIcon, RefreshCwIcon, Trash2Icon } from '@lucide/vue'
import type { WordDTO } from '#shared/types'
import { toast } from 'vue-sonner'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Spinner } from '@/components/ui/spinner'

const route = useRoute()
const id = Number(route.params.id)

const { data: deck, refresh: refreshDeck, error } = await useFetch(`/api/decks/${id}`)
// Not awaited: the page renders right away and the table shows a spinner while the words load.
const { data: words, status: wordsStatus, refresh: refreshWords } = useFetch<WordDTO[]>(`/api/decks/${id}/words`, { lazy: true })
const wordsLoading = computed(() => wordsStatus.value === 'pending' && !words.value)
if (error.value) throw createError({ statusCode: 404, statusMessage: 'Deck not found', fatal: true })
useHead({ title: () => deck.value?.name ?? 'Deck' })

const selected = ref<WordDTO | null>(null)
const leeches = computed(() => (words.value ?? []).filter(w => w.leech))
const deadline = ref(deck.value?.deadline ?? '')

const refresh = () => Promise.all([refreshDeck(), refreshWords()])

// Reloads the plan numbers and the words together.
const reloading = ref(false)
async function reload() {
  reloading.value = true
  try {
    await refresh()
  }
  finally {
    reloading.value = false
  }
}

async function saveDeadline() {
  try {
    await $fetch(`/api/decks/${id}`, { method: 'PATCH', body: { deadline: deadline.value || null } })
    await refreshDeck()
    toast.success('Deadline updated')
  }
  catch (e) {
    toastError(e)
  }
}

// One shared confirmation dialog for both deletes.
const pendingDelete = ref<{ title: string, description: string, run: () => Promise<void> } | null>(null)
const confirmOpen = ref(false)

function askDeleteDeck() {
  confirmOpen.value = true
  pendingDelete.value = {
    title: `Delete “${deck.value?.name}”?`,
    description: 'The deck and all its words will be deleted. This cannot be undone.',
    run: async () => {
      await $fetch(`/api/decks/${id}`, { method: 'DELETE' })
      await navigateTo('/')
    },
  }
}

function askDeleteWord(w: WordDTO) {
  confirmOpen.value = true
  pendingDelete.value = {
    title: `Delete “${w.term}”?`,
    description: 'The word and its review history will be deleted. This cannot be undone.',
    run: async () => {
      await $fetch(`/api/words/${w.id}`, { method: 'DELETE' })
      await refresh()
      toast.success('Word deleted')
    },
  }
}

async function confirmDelete() {
  try {
    await pendingDelete.value?.run()
  }
  catch (e) {
    toastError(e)
  }
}

function status(w: WordDTO) {
  return w.isNew ? { label: 'New', variant: 'outline' as const } : { label: 'Learned', variant: 'default' as const }
}

function updateLeech(w: WordDTO) {
  if (!words.value) return
  words.value = words.value.map(x => (x.id === w.id ? w : x))
  refreshDeck()
}
</script>

<template>
  <div v-if="deck" class="space-y-6">
    <div class="space-y-3">
      <NuxtLink to="/" class="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeftIcon class="size-3.5" /> All decks
      </NuxtLink>
      <div class="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 class="text-2xl font-semibold tracking-tight">
            {{ deck.name }}
          </h1>
          <p class="text-sm text-muted-foreground">
            {{ languageLabel(deck.targetLang) }} from {{ languageLabel(deck.nativeLang) }}
          </p>
        </div>
        <div class="flex items-end gap-2">
          <div class="space-y-1">
            <Label for="deadline" class="text-xs">
              Deadline
            </Label>
            <Input id="deadline" v-model="deadline" type="date" class="w-40" @change="saveDeadline" />
          </div>
          <Button variant="ghost" size="icon" aria-label="Delete deck" @click="askDeleteDeck">
            <Trash2Icon />
          </Button>
        </div>
      </div>
    </div>

    <PlanCard :plan="deck.plan" :deck-id="id" />

    <Tabs default-value="words">
      <TabsList>
        <TabsTrigger value="words">
          Words<template v-if="words"> ({{ words.length }})</template>
        </TabsTrigger>
        <TabsTrigger value="leeches">
          Leeches ({{ leeches.length }})
        </TabsTrigger>
      </TabsList>

      <TabsContent value="words" class="space-y-4 pt-2">
        <div class="flex justify-end gap-2">
          <Button
            variant="outline"
            size="icon"
            aria-label="Reload"
            title="Reload"
            :disabled="reloading"
            @click="reload"
          >
            <RefreshCwIcon :class="{ 'animate-spin': reloading }" />
          </Button>
          <AddWordsDialog :deck-id="id" @added="refresh" />
        </div>
        <div v-if="wordsLoading" class="flex justify-center rounded-lg border py-16">
          <Badge variant="secondary">
            <Spinner />
            Loading
          </Badge>
        </div>
        <div v-else-if="words?.length" class="rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Word</TableHead>
                <TableHead>Translation</TableHead>
                <TableHead>Status</TableHead>
                <TableHead class="text-right">
                  Next review
                </TableHead>
                <TableHead class="w-10">
                  <span class="sr-only">Actions</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              <TableRow v-for="w in words" :key="w.id" class="cursor-pointer" @click="selected = w">
                <TableCell class="font-medium">
                  {{ w.term }}
                  <FlameIcon v-if="w.leech" class="ml-1 inline size-3.5 text-orange-500" />
                </TableCell>
                <TableCell>{{ w.translation }}</TableCell>
                <TableCell>
                  <Badge :variant="status(w).variant">
                    {{ status(w).label }}
                  </Badge>
                </TableCell>
                <TableCell class="text-right text-muted-foreground">
                  {{ w.due ? new Date(w.due).toLocaleDateString() : '' }}
                </TableCell>
                <TableCell class="text-right">
                  <Button variant="ghost" size="icon" :aria-label="`Delete ${w.term}`" @click.stop="askDeleteWord(w)">
                    <Trash2Icon />
                  </Button>
                </TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </div>
        <p v-else class="py-8 text-center text-sm text-muted-foreground">
          No words yet. Add a list to get started.
        </p>
      </TabsContent>

      <TabsContent value="leeches" class="space-y-4 pt-2">
        <p class="text-sm text-muted-foreground">
          Words that failed four times stop getting plain repeats. Give each one a different angle instead.
        </p>
        <Card v-for="w in leeches" :key="w.id">
          <CardContent>
            <LeechPanel :word="w" @updated="updateLeech" />
          </CardContent>
        </Card>
        <p v-if="!leeches.length" class="py-8 text-center text-sm text-muted-foreground">
          No leeches. Nothing is eating your review time.
        </p>
      </TabsContent>

    </Tabs>

    <AlertDialog v-model:open="confirmOpen">
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{{ pendingDelete?.title }}</AlertDialogTitle>
          <AlertDialogDescription>{{ pendingDelete?.description }}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction variant="destructive" @click="confirmDelete">
            Delete
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>

    <WordDialog :word="selected" @close="selected = null" @changed="refresh" />
  </div>
</template>
