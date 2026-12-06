<script setup lang="ts">
/** Picks a CEFR level, A1 to C2. `label` names what the level is for, for screen readers. */
defineProps<{ label: string }>()
const level = defineModel<Level>({ required: true })

/** The stepper's value is 1-based: A1 = 1 ... C2 = 6. */
function pick(step: number | undefined) {
  const picked = LEVELS[(step ?? 1) - 1]
  if (picked && picked !== level.value) level.value = picked
}
</script>

<template>
  <Stepper :model-value="LEVELS.indexOf(level) + 1" :linear="false" class="w-full items-start" @update:model-value="pick">
    <StepperItem v-for="(l, i) in LEVELS" :key="l" :step="i + 1" class="relative flex-1 flex-col">
      <StepperTrigger :aria-label="`${label}: ${l}`">
        <StepperIndicator class="size-10 border text-sm font-medium text-muted-foreground group-data-[state=active]:border-transparent">
          {{ l }}
        </StepperIndicator>
      </StepperTrigger>
      <StepperSeparator
        v-if="i < LEVELS.length - 1"
        class="absolute top-5 left-[calc(50%+28px)] block h-0.5 w-[calc(100%-56px)] shrink-0 rounded-full"
      />
    </StepperItem>
  </Stepper>
</template>
