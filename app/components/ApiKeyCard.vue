<script setup lang="ts">
import { CheckIcon, CopyIcon } from '@lucide/vue'
import type { ApiKeyStatus, CreatedApiKey } from '#shared/types'

const { data: status, refresh } = await useFetch<ApiKeyStatus>('/api/settings/api-key')
const endpoint = `${useRequestURL().origin}/mcp`

const confirmOpen = ref(false)
/** The full key, held only while the dialog is open. It is cleared when the dialog closes. */
const newKey = ref('')
const keyOpen = computed({
  get: () => newKey.value !== '',
  set: (open) => {
    if (!open) newKey.value = ''
  },
})

const { copy, copied } = useClipboard({ copiedDuring: 2000 })
const { busy, run } = useAction()

const create = () => run(async () => {
  const created = await $fetch<CreatedApiKey>('/api/settings/api-key', { method: 'POST' })
  newKey.value = created.key
  await refresh()
})
</script>

<template>
  <Card>
    <CardHeader>
      <CardTitle>API key</CardTitle>
      <CardDescription>
        Lets an AI assistant add words to your decks through MCP at <code class="text-foreground">{{ endpoint }}</code>.
        Send it as <code class="text-foreground">Authorization: Bearer &lt;key&gt;</code>.
      </CardDescription>
    </CardHeader>
    <CardContent class="flex flex-wrap items-center justify-between gap-4">
      <p class="text-sm text-muted-foreground">
        <template v-if="status?.exists">
          Active key <code class="rounded bg-muted px-1.5 py-0.5 font-mono text-foreground">{{ status.prefix }}…</code>
          · created {{ formatDate(status.createdAt) }}
        </template>
        <template v-else>
          You have no API key yet.
        </template>
      </p>
      <Button v-if="status?.exists" variant="outline" :disabled="busy" @click="confirmOpen = true">
        Create a new key
      </Button>
      <Button v-else :disabled="busy" @click="create">
        Create API key
      </Button>
    </CardContent>
  </Card>

  <ConfirmDialog
    v-model:open="confirmOpen"
    title="Create a new key?"
    description="You can only have one key. The current key stops working as soon as the new one is created."
    confirm-label="Create new key"
    @confirm="create"
  />

  <Dialog v-model:open="keyOpen">
    <DialogContent class="sm:max-w-md" @interact-outside.prevent>
      <DialogHeader>
        <DialogTitle>Your API key</DialogTitle>
        <DialogDescription>
          Copy it now. It is shown only once: after you close this window it cannot be shown again and you will have to create a new key.
        </DialogDescription>
      </DialogHeader>
      <div class="flex gap-2">
        <Input :model-value="newKey" readonly class="font-mono text-xs" aria-label="API key" @focus="($event.target as HTMLInputElement).select()" />
        <Button variant="outline" size="icon" aria-label="Copy API key" @click="copy(newKey)">
          <CheckIcon v-if="copied" />
          <CopyIcon v-else />
        </Button>
      </div>
      <DialogFooter>
        <Button @click="keyOpen = false">
          Done
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
</template>
