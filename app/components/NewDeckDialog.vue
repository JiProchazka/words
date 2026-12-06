<script setup lang="ts">
import { PlusIcon } from '@lucide/vue'

const emit = defineEmits<{ created: [id: number] }>()

const open = ref(false)
const form = reactive({ name: '', targetLang: TARGET_LANG, nativeLang: NATIVE_LANG, deadline: '' })
const { busy, run } = useAction()

const submit = () => run(async () => {
  const deck = await $fetch('/api/decks', {
    method: 'POST',
    body: { ...form, deadline: form.deadline || null },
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
      <form class="space-y-4" @submit.prevent="submit">
        <div class="space-y-2">
          <Label for="deck-name">Name</Label>
          <Input id="deck-name" v-model="form.name" placeholder="Basics" maxlength="80" required autofocus />
        </div>
        <div class="grid grid-cols-2 gap-4">
          <div class="space-y-2">
            <Label for="deck-target">I am learning</Label>
            <Select v-model="form.targetLang">
              <SelectTrigger id="deck-target" class="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem v-for="l in LEARNABLE_LANGUAGES" :key="l.code" :value="l.code">
                  {{ l.label }}
                </SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div class="space-y-2">
            <Label for="deck-native">My language</Label>
            <Input id="deck-native" :model-value="languageLabel(form.nativeLang)" readonly />
          </div>
        </div>
        <div class="space-y-2">
          <Label for="deck-deadline">Deadline (optional)</Label>
          <Input id="deck-deadline" v-model="form.deadline" type="date" />
          <p class="text-xs text-muted-foreground">
            The deck shows how many days are left until then.
          </p>
        </div>
        <DialogFooter>
          <Button type="submit" :disabled="busy || !form.name.trim()">
            Create deck
          </Button>
        </DialogFooter>
      </form>
    </DialogContent>
  </Dialog>
</template>
