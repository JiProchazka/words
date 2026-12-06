<script setup lang="ts">
import { PlusIcon } from '@lucide/vue'

const emit = defineEmits<{ created: [id: number] }>()

const { data: languages } = await useLanguages()
/** A deck needs the user's own language and a language to learn; both are set on the Settings page. */
const ready = computed(() => !!languages.value?.native && languages.value.learned.length > 0)

const open = ref(false)
const form = reactive({ name: '', languageId: languages.value?.learned[0]?.id, deadline: '' })
// The list can change while the page is open (a language added or deleted in Settings).
watch(() => languages.value?.learned, (learned) => {
  if (!learned?.some(l => l.id === form.languageId)) form.languageId = learned?.[0]?.id
})

const { busy, run } = useAction()

const submit = () => run(async () => {
  const deck = await $fetch('/api/decks', {
    method: 'POST',
    body: { name: form.name, languageId: form.languageId, deadline: form.deadline || null },
  })
  open.value = false
  form.name = ''
  form.deadline = ''
  emit('created', deck.id)
})
</script>

<template>
  <Dialog v-model:open="open">
    <DialogTrigger as-child>
      <Button><PlusIcon /> New deck</Button>
    </DialogTrigger>
    <DialogContent class="sm:max-w-md">
      <DialogHeader>
        <DialogTitle>New deck</DialogTitle>
        <DialogDescription>You can add the words in the next step.</DialogDescription>
      </DialogHeader>

      <div v-if="!ready" class="space-y-3 text-sm">
        <p>
          Before the first deck, tell the app which language is yours and which language you want to learn.
        </p>
        <Button as-child>
          <NuxtLink to="/settings">
            Set up your languages
          </NuxtLink>
        </Button>
      </div>

      <form v-else class="space-y-4" @submit.prevent="submit">
        <div class="space-y-2">
          <Label for="deck-name">Name</Label>
          <Input id="deck-name" v-model="form.name" placeholder="Basics" maxlength="80" required autofocus />
        </div>
        <div class="grid grid-cols-2 gap-4">
          <div class="space-y-2">
            <Label for="deck-language">I am learning</Label>
            <Select v-model="form.languageId">
              <SelectTrigger id="deck-language" class="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem v-for="l in languages?.learned" :key="l.id" :value="l.id">
                  {{ l.name }}
                </SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div class="space-y-2">
            <Label for="deck-native">My language</Label>
            <Input id="deck-native" :model-value="languages?.native ?? ''" readonly />
          </div>
        </div>
        <p class="text-xs text-muted-foreground">
          Both lists come from your <NuxtLink to="/settings" class="underline underline-offset-4">Settings</NuxtLink>.
        </p>
        <div class="space-y-2">
          <Label for="deck-deadline">Deadline (optional)</Label>
          <Input id="deck-deadline" v-model="form.deadline" type="date" />
          <p class="text-xs text-muted-foreground">
            The deck shows how many days are left until then.
          </p>
        </div>
        <DialogFooter>
          <Button type="submit" :disabled="busy || !form.name.trim() || !form.languageId">
            Create deck
          </Button>
        </DialogFooter>
      </form>
    </DialogContent>
  </Dialog>
</template>
