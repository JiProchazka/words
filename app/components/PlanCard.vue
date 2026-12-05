<script setup lang="ts">
import { CircleAlertIcon, CircleCheckIcon, TriangleAlertIcon } from '@lucide/vue'
import type { Plan } from '#shared/types'

const props = defineProps<{ plan: Plan, deckId: number }>()

const learnedPct = computed(() => (props.plan.total ? (props.plan.graduated / props.plan.total) * 100 : 0))
const unrealistic = computed(() => props.plan.status === 'unrealistic' || props.plan.status === 'overdue')
const tight = computed(() => props.plan.status === 'tight')
const nothingToDo = computed(() => !props.plan.dueCount && !props.plan.inProgress && !props.plan.remainingToday)
</script>

<template>
  <Card>
    <CardHeader>
      <CardTitle>Today</CardTitle>
      <CardDescription>
        <template v-if="plan.daysLeft !== null && plan.status !== 'done'">
          {{ plan.daysLeft }} day{{ plan.daysLeft === 1 ? '' : 's' }} left ·
        </template>
        {{ plan.graduated }} of {{ plan.total }} words learned
      </CardDescription>
    </CardHeader>
    <CardContent class="space-y-4">
      <Progress :model-value="learnedPct" />

      <dl class="grid grid-cols-2 gap-3 text-sm sm:grid-cols-5">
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
            In a batch
          </dt>
          <dd class="text-lg font-semibold">
            {{ plan.inProgress }}
          </dd>
        </div>
        <div>
          <dt class="text-muted-foreground">
            Learned
          </dt>
          <dd class="text-lg font-semibold">
            {{ plan.graduated }}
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
            New today
          </dt>
          <dd class="text-lg font-semibold">
            {{ plan.introducedToday }} / {{ plan.dailyTarget }}
          </dd>
        </div>
      </dl>

      <Alert :variant="unrealistic ? 'destructive' : 'default'" :class="tight ? 'border-amber-500/50 text-amber-700 dark:text-amber-400' : ''">
        <TriangleAlertIcon v-if="unrealistic || tight" />
        <CircleCheckIcon v-else-if="plan.status === 'done' || plan.status === 'on-track'" />
        <CircleAlertIcon v-else />
        <AlertDescription>{{ plan.message }}</AlertDescription>
      </Alert>

      <div class="flex flex-wrap items-center gap-3">
        <Button as-child :disabled="nothingToDo">
          <NuxtLink :to="`/decks/${deckId}/learn`">
            Start today's session
          </NuxtLink>
        </Button>
        <span class="text-sm text-muted-foreground">
          {{ plan.dueCount }} review{{ plan.dueCount === 1 ? '' : 's' }}
          <template v-if="plan.inProgress + plan.remainingToday">
            · {{ plan.inProgress }} in progress, up to {{ plan.remainingToday }} new
          </template>
        </span>
      </div>
    </CardContent>
  </Card>
</template>
