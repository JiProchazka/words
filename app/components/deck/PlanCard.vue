<script setup lang="ts">
import type { Plan } from '#shared/types'

const props = defineProps<{ plan: Plan, deckId: number }>()

const todayCount = computed(() => props.plan.newCount + props.plan.dueCount)
const numbers = computed(() => [
  { label: 'New', value: props.plan.newCount },
  { label: 'Due today', value: props.plan.dueCount },
  { label: 'Learned', value: props.plan.learned },
])
</script>

<template>
  <Card>
    <CardHeader>
      <CardTitle>Today</CardTitle>
      <CardDescription>
        {{ plan.learned }} of {{ plan.total }} words learned
        <template v-if="plan.daysLeft !== null">
          · {{ pluralize(plan.daysLeft, 'day') }} to the deadline
        </template>
      </CardDescription>
    </CardHeader>
    <CardContent class="space-y-4">
      <Progress :model-value="learnedPercent(plan)" />

      <dl class="grid grid-cols-3 gap-3 text-sm">
        <div v-for="n in numbers" :key="n.label">
          <dt class="text-muted-foreground">
            {{ n.label }}
          </dt>
          <dd class="text-lg font-semibold">
            {{ n.value }}
          </dd>
        </div>
      </dl>

      <div class="flex flex-wrap items-center gap-3">
        <!-- A link cannot be disabled, so with nothing to do the button is not a link at all. -->
        <Button v-if="todayCount" as-child>
          <NuxtLink :to="`/decks/${deckId}/learn`">
            Start today's session
          </NuxtLink>
        </Button>
        <Button v-else disabled>
          Start today's session
        </Button>
        <span class="text-sm text-muted-foreground">
          {{ pluralize(todayCount, 'word') }}: {{ plan.dueCount }} to review, {{ plan.newCount }} new
        </span>
      </div>
    </CardContent>
  </Card>
</template>
