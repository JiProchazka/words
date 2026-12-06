<script setup lang="ts">
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Stepper,
  StepperIndicator,
  StepperItem,
  StepperSeparator,
  StepperTrigger,
} from '@/components/ui/stepper'

useHead({ title: 'Settings' })

const { data: levels } = await useFetch('/api/settings/levels')

/** The stepper's value is 1-based: A1 = 1 ... C2 = 6. */
const stepOf = (lang: string) => LEVELS.indexOf(levels.value?.[lang] ?? DEFAULT_LEVEL) + 1

async function setLevel(lang: string, step: number | undefined) {
  const level = LEVELS[(step ?? 1) - 1]
  if (!level || !levels.value || levels.value[lang] === level) return
  const previous = levels.value[lang] ?? DEFAULT_LEVEL
  levels.value = { ...levels.value, [lang]: level }
  try {
    await $fetch('/api/settings/levels', { method: 'PUT', body: { lang, level } })
  }
  catch (e) {
    levels.value = { ...levels.value, [lang]: previous }
    toastError(e)
  }
}
</script>

<template>
  <div class="space-y-8">
    <div>
      <h1 class="text-2xl font-semibold tracking-tight">
        Settings
      </h1>
      <p class="text-sm text-muted-foreground">
        Saved for your account.
      </p>
    </div>

    <Card>
      <CardHeader>
        <CardTitle>Level per Language</CardTitle>
        <CardDescription>
          Pick the level you are at for each language you can learn.
        </CardDescription>
      </CardHeader>
      <CardContent class="space-y-8">
        <div v-for="l in LEARNABLE_LANGUAGES" :key="l.code" class="space-y-3">
          <div class="flex items-baseline justify-between">
            <span class="font-medium">{{ l.label }}</span>
            <span class="text-sm text-muted-foreground">{{ levels?.[l.code] ?? DEFAULT_LEVEL }}</span>
          </div>
          <Stepper
            :model-value="stepOf(l.code)"
            :linear="false"
            class="w-full items-start"
            @update:model-value="step => setLevel(l.code, step)"
          >
            <StepperItem
              v-for="(level, i) in LEVELS"
              :key="level"
              :step="i + 1"
              class="relative flex-1 flex-col"
            >
              <StepperTrigger :aria-label="`${l.label}: ${level}`">
                <StepperIndicator class="size-10 border text-sm font-medium text-muted-foreground group-data-[state=active]:border-transparent">
                  {{ level }}
                </StepperIndicator>
              </StepperTrigger>
              <StepperSeparator
                v-if="i < LEVELS.length - 1"
                class="absolute top-5 left-[calc(50%+28px)] block h-0.5 w-[calc(100%-56px)] shrink-0 rounded-full"
              />
            </StepperItem>
          </Stepper>
        </div>
      </CardContent>
    </Card>

    <ApiKeyCard />
  </div>
</template>
