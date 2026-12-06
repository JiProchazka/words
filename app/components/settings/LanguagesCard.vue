<script setup lang="ts">
import { PencilIcon, PlusIcon, Trash2Icon } from '@lucide/vue'
import type { LearnedLanguage } from '#shared/types'
import { toast } from 'vue-sonner'

const { data: languages, refresh } = await useLanguages()
const { busy, run } = useAction()

// --- My language -------------------------------------------------------------
const native = ref(languages.value?.native ?? '')
const nativeChanged = computed(() => native.value.trim() !== '' && native.value.trim() !== (languages.value?.native ?? ''))

const saveNative = () => run(async () => {
  await $fetch('/api/settings/native-language', { method: 'PUT', body: { name: native.value } })
  await refresh()
  native.value = languages.value?.native ?? ''
  toast.success('Your language is saved')
})

// --- Languages I learn -------------------------------------------------------
const newName = ref('')

const add = () => run(async () => {
  await $fetch('/api/settings/languages', { method: 'POST', body: { name: newName.value } })
  newName.value = ''
  await refresh()
})

const setLevel = (language: LearnedLanguage, level: Level) => run(async () => {
  await $fetch(`/api/settings/languages/${language.id}`, { method: 'PATCH', body: { level } })
  await refresh()
})

/** The language being renamed, and the name typed so far. */
const renaming = ref<{ id: number, name: string } | null>(null)

const rename = () => run(async () => {
  if (!renaming.value) return
  await $fetch(`/api/settings/languages/${renaming.value.id}`, { method: 'PATCH', body: { name: renaming.value.name } })
  renaming.value = null
  await refresh()
})

// --- Deleting a language takes its decks and their words along ----------------
// `deleting` stays set after the dialog closes: the confirm button closes the dialog before the
// confirm handler runs, and the dialog still shows the language while it fades out.
const deleting = ref<LearnedLanguage | null>(null)
const deleteOpen = ref(false)
function askDelete(language: LearnedLanguage) {
  deleting.value = language
  deleteOpen.value = true
}
const deletingWords = computed(() => (deleting.value?.decks ?? []).reduce((sum, d) => sum + d.wordCount, 0))
const deleteText = computed(() => {
  const language = deleting.value
  if (!language) return { title: '', description: '', label: '' }
  if (!language.decks.length) {
    return {
      title: `Delete ${language.name}?`,
      description: `No deck uses ${language.name}, so only the language and your level for it are deleted.`,
      label: 'Delete language',
    }
  }
  const decks = pluralize(language.decks.length, 'deck')
  const words = pluralize(deletingWords.value, 'word')
  return {
    title: `Delete ${language.name} and its ${decks}?`,
    description: `Deleting a language also deletes every deck that teaches it. This cannot be undone.`,
    label: `Delete ${language.name}, ${decks} and ${words}`,
  }
})

const confirmDelete = () => run(async () => {
  const language = deleting.value
  if (!language) return
  await $fetch(`/api/settings/languages/${language.id}`, { method: 'DELETE' })
  await refresh()
  // Other pages keep their own copy of the deck list; it is stale now.
  await refreshNuxtData()
  toast.success(`${language.name} deleted`)
})
</script>

<template>
  <Card>
    <CardHeader>
      <CardTitle>Languages</CardTitle>
      <CardDescription>
        Your own language, and the languages you learn. A deck is always for one of the languages you learn.
      </CardDescription>
    </CardHeader>
    <CardContent class="space-y-8">
      <form class="space-y-2" @submit.prevent="saveNative">
        <Label for="native-language">My language</Label>
        <div class="flex gap-2">
          <Input id="native-language" v-model="native" maxlength="60" placeholder="For example Czech" class="max-w-xs" />
          <Button type="submit" variant="outline" :disabled="busy || !nativeChanged">
            Save
          </Button>
        </div>
        <p class="text-xs text-muted-foreground">
          Translations, notes and the AI's explanations are written in this language.
        </p>
      </form>

      <div class="space-y-4">
        <div>
          <p class="text-sm font-medium">
            Languages I learn
          </p>
          <p class="text-xs text-muted-foreground">
            Set your level for each one: the sentence exercises are written for it.
          </p>
        </div>

        <p v-if="!languages?.learned.length" class="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
          No languages yet. Add the first one below.
        </p>

        <div v-for="l in languages?.learned" :key="l.id" class="space-y-3 rounded-lg border p-4">
          <form v-if="renaming?.id === l.id" class="flex gap-2" @submit.prevent="rename">
            <Input v-model="renaming.name" maxlength="60" :aria-label="`New name for ${l.name}`" class="max-w-xs" autofocus />
            <Button type="submit" size="sm" :disabled="busy || !renaming.name.trim()">
              Save
            </Button>
            <Button type="button" size="sm" variant="ghost" @click="renaming = null">
              Cancel
            </Button>
          </form>
          <div v-else class="flex items-center justify-between gap-2">
            <div>
              <span class="font-medium">{{ l.name }}</span>
              <span class="ml-2 text-sm text-muted-foreground">{{ l.level }} · {{ pluralize(l.decks.length, 'deck') }}</span>
            </div>
            <div class="flex gap-1">
              <Button variant="ghost" size="icon" :aria-label="`Rename ${l.name}`" @click="renaming = { id: l.id, name: l.name }">
                <PencilIcon />
              </Button>
              <Button variant="ghost" size="icon" :aria-label="`Delete ${l.name}`" @click="askDelete(l)">
                <Trash2Icon />
              </Button>
            </div>
          </div>
          <LevelStepper :model-value="l.level" :label="l.name" @update:model-value="level => setLevel(l, level)" />
        </div>

        <form class="flex gap-2" @submit.prevent="add">
          <Input v-model="newName" maxlength="60" placeholder="For example English" aria-label="Language to add" class="max-w-xs" />
          <Button type="submit" :disabled="busy || !newName.trim()">
            <PlusIcon /> Add language
          </Button>
        </form>
      </div>
    </CardContent>
  </Card>

  <ConfirmDialog
    v-model:open="deleteOpen"
    :title="deleteText.title"
    :description="deleteText.description"
    :confirm-label="deleteText.label"
    :confirm-phrase="deleting?.decks.length ? deleting.name : undefined"
    destructive
    @confirm="confirmDelete"
  >
    <div v-if="deleting?.decks.length" class="space-y-2 rounded-lg border border-destructive/40 bg-destructive/5 p-3 text-sm">
      <p class="font-medium">
        This will be deleted for good:
      </p>
      <ul class="list-disc space-y-0.5 pl-5">
        <li v-for="d in deleting.decks" :key="d.id">
          the deck <span class="font-medium">{{ d.name }}</span> with {{ pluralize(d.wordCount, 'word') }}
        </li>
        <li>the review history of all {{ pluralize(deletingWords, 'word') }}</li>
        <li>the language {{ deleting.name }} and your level for it</li>
      </ul>
    </div>
  </ConfirmDialog>
</template>
