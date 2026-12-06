<script setup lang="ts">
import { BookOpenIcon, FlameIcon } from '@lucide/vue'

useHead({ title: 'Decks' })
const { data: decks } = await useFetch('/api/decks')
</script>

<template>
  <div class="space-y-6">
    <div class="flex items-end justify-between gap-4">
      <div>
        <h1 class="text-2xl font-semibold tracking-tight">
          Your decks
        </h1>
        <p class="text-sm text-muted-foreground">
          A deck is a list of words for one language and, optionally, a deadline.
        </p>
      </div>
      <NewDeckDialog @created="id => navigateTo(`/decks/${id}`)" />
    </div>

    <div v-if="!decks?.length" class="rounded-xl border border-dashed p-10 text-center">
      <BookOpenIcon class="mx-auto mb-3 size-8 text-muted-foreground" />
      <p class="font-medium">
        No decks yet
      </p>
      <p class="text-sm text-muted-foreground">
        Create one, paste in a few hundred words and the app plans the rest.
      </p>
    </div>

    <div v-else class="grid gap-4 sm:grid-cols-2">
      <NuxtLink v-for="d in decks" :key="d.id" :to="`/decks/${d.id}`">
        <Card class="h-full transition-colors hover:bg-muted/40">
          <CardHeader>
            <CardTitle>{{ d.name }}</CardTitle>
            <CardDescription>
              {{ languageLabel(d.targetLang) }} from {{ languageLabel(d.nativeLang) }}
              <template v-if="d.deadline">
                · by {{ d.deadline }}
              </template>
            </CardDescription>
          </CardHeader>
          <CardContent class="space-y-3">
            <Progress :model-value="learnedPercent(d.plan)" />
            <div class="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
              <span>{{ d.plan.learned }} / {{ d.plan.total }} learned</span>
              <Badge v-if="d.plan.dueCount" variant="secondary">
                {{ d.plan.dueCount }} due
              </Badge>
              <Badge v-if="d.plan.leechCount" variant="outline">
                <FlameIcon /> {{ pluralize(d.plan.leechCount, 'leech', 'leeches') }}
              </Badge>
            </div>
          </CardContent>
        </Card>
      </NuxtLink>
    </div>
  </div>
</template>
