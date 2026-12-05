import type { Plan } from '#shared/types'

/** Comfortable pace for brand-new words, per day. */
const COMFORTABLE = 25
const MAX_REALISTIC = 40
/** New words need a few days of reviews after the last learning day. */
const CONSOLIDATION_DAYS = 3

export interface PlanInput {
  total: number
  newCount: number
  inProgress: number
  graduated: number
  dueCount: number
  leechCount: number
  introducedToday: number
  deadline: string | null
}

export function computePlan(i: PlanInput): Plan {
  const base = {
    total: i.total,
    newCount: i.newCount,
    inProgress: i.inProgress,
    graduated: i.graduated,
    dueCount: i.dueCount,
    leechCount: i.leechCount,
    introducedToday: i.introducedToday,
  }
  const notStarted = i.newCount
  const pool = notStarted + i.introducedToday

  if (i.total > 0 && notStarted === 0 && i.inProgress === 0) {
    return { ...base, daysLeft: null, dailyTarget: 0, remainingToday: 0, status: 'done', message: 'Every word has been introduced. From here it is just reviews.' }
  }

  if (!i.deadline) {
    const dailyTarget = Math.min(COMFORTABLE, pool)
    return {
      ...base,
      daysLeft: null,
      dailyTarget,
      remainingToday: Math.max(0, dailyTarget - i.introducedToday),
      status: 'no-deadline',
      message: `No deadline set, so the pace is a steady ${COMFORTABLE} new words a day.`,
    }
  }

  const left = daysUntil(i.deadline)
  const daysLeft = left + 1 // today counts

  if (daysLeft <= 0) {
    return {
      ...base,
      daysLeft: 0,
      dailyTarget: pool,
      remainingToday: Math.max(0, pool - i.introducedToday),
      status: 'overdue',
      message: 'The deadline has passed. Move it, or keep going at your own pace.',
    }
  }

  const dailyTarget = Math.ceil(pool / daysLeft)
  const remainingToday = Math.max(0, dailyTarget - i.introducedToday)
  const finishDays = Math.ceil(pool / COMFORTABLE)
  const finishDate = new Date()
  finishDate.setDate(finishDate.getDate() + finishDays - 1)
  const finishLabel = finishDate.toLocaleDateString(undefined, { day: 'numeric', month: 'short' })

  if (dailyTarget > MAX_REALISTIC) {
    return {
      ...base, daysLeft, dailyTarget, remainingToday, status: 'unrealistic',
      message: `This needs ${dailyTarget} new words a day, which is more than most people can retain. At ${COMFORTABLE} a day you would finish introducing them around ${finishLabel}. Consider a later deadline or fewer words.`,
    }
  }
  if (dailyTarget > COMFORTABLE) {
    return {
      ...base, daysLeft, dailyTarget, remainingToday, status: 'tight',
      message: `${dailyTarget} new words a day is possible but heavy, and reviews will pile up. Keep every day, no catching up later.`,
    }
  }
  if (daysLeft <= CONSOLIDATION_DAYS && pool > 0) {
    return {
      ...base, daysLeft, dailyTarget, remainingToday, status: 'tight',
      message: `Only ${daysLeft} day${daysLeft === 1 ? '' : 's'} left. Words introduced now will be recognised, but they will not have had time to settle.`,
    }
  }
  return {
    ...base, daysLeft, dailyTarget, remainingToday, status: 'on-track',
    message: `${dailyTarget} new word${dailyTarget === 1 ? '' : 's'} a day for ${daysLeft} days gets you there.`,
  }
}
