<script setup lang="ts">
/**
 * Asks before something that cannot be taken back. What exactly will be lost goes in the default slot.
 * With `confirmPhrase` the button stays disabled until the person has typed that text.
 */
const props = defineProps<{
  title: string
  description: string
  confirmLabel: string
  destructive?: boolean
  confirmPhrase?: string
}>()
const emit = defineEmits<{ confirm: [] }>()
const open = defineModel<boolean>('open', { default: false })

const typed = ref('')
watch(open, () => { typed.value = '' })
const phraseId = useId()
const confirmed = computed(() => !props.confirmPhrase || typed.value.trim().toLowerCase() === props.confirmPhrase.toLowerCase())
</script>

<template>
  <AlertDialog v-model:open="open">
    <AlertDialogContent>
      <AlertDialogHeader>
        <AlertDialogTitle>{{ title }}</AlertDialogTitle>
        <AlertDialogDescription>{{ description }}</AlertDialogDescription>
      </AlertDialogHeader>
      <slot />
      <div v-if="confirmPhrase" class="space-y-1.5">
        <Label :for="phraseId">
          Type <span class="font-semibold">{{ confirmPhrase }}</span> to confirm
        </Label>
        <Input :id="phraseId" v-model="typed" autocomplete="off" spellcheck="false" />
      </div>
      <AlertDialogFooter>
        <AlertDialogCancel>Cancel</AlertDialogCancel>
        <AlertDialogAction :variant="destructive ? 'destructive' : 'default'" :disabled="!confirmed" @click="emit('confirm')">
          {{ confirmLabel }}
        </AlertDialogAction>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>
</template>
