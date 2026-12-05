<script setup lang="ts">
import type { Plan } from '#shared/types'

const props = defineProps<{ plan: Plan, deckId: number }>()

const learnedPct = computed(() => (props.plan.total ? (props.plan.learned / props.plan.total) * 100 : 0))
const todayCount = computed(() => props.plan.newCount + props.plan.dueCount)
</script>

<template>
  <Card>
    <CardHeader>
      <CardTitle>Today</CardTitle>
      <CardDescription>
        {{ plan.learned }} of {{ plan.total }} words learned
        <template v-if="plan.daysLeft !== null">
          · {{ plan.daysLeft }} day{{ plan.daysLeft === 1 ? '' : 's' }} to the deadline
        </template>
      </CardDescription>
    </CardHeader>
    <CardContent class="space-y-4">
      <Progress :model-value="learnedPct" />

      <dl class="grid grid-cols-3 gap-3 text-sm">
        <div>
          <dt class="text-muted-foreground">
            New
          </dt>
          <dd class="text-lg font-semibold">
            {{ plan.newCount }}
          </dd>
        </div>
        <div>
          <dt class="text-muted-foreground">
            Due now
          </dt>
          <dd class="text-lg font-semibold">
            {{ plan.dueCount }}
          </dd>
        </div>
        <div>
          <dt class="text-muted-foreground">
            Learned
          </dt>
          <dd class="text-lg font-semibold">
            {{ plan.learned }}
          </dd>
        </div>
      </dl>

      <div class="flex flex-wrap items-center gap-3">
        <Button as-child :disabled="!todayCount">
          <NuxtLink :to="`/decks/${deckId}/learn`">
            Start today's session
          </NuxtLink>
        </Button>
        <span class="text-sm text-muted-foreground">
          {{ todayCount }} word{{ todayCount === 1 ? '' : 's' }}: {{ plan.dueCount }} to review, {{ plan.newCount }} new
        </span>
      </div>
    </CardContent>
  </Card>
</template>
