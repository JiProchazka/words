import { createEmptyCard, fsrs, generatorParameters, Rating, type Card } from 'ts-fsrs'

// Everything within a day is one session, so FSRS only schedules day-level intervals.
const scheduler = fsrs(generatorParameters({ enable_short_term: false }))

function revive(json: string): Card {
  const c = JSON.parse(json)
  return { ...c, due: new Date(c.due), last_review: c.last_review ? new Date(c.last_review) : undefined }
}

/** Midnight at the start of tomorrow, in the server's time zone. */
export function startOfTomorrow(now = new Date()): Date {
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1)
}

/**
 * A word is due for the whole of its due day, not only from the hour FSRS picked: a word answered
 * yesterday evening with a one-day interval can be reviewed this morning.
 */
export function isDueToday(due: Date | null, now = new Date()): boolean {
  return due !== null && due < startOfTomorrow(now)
}

/** Next FSRS card for a word. A word without a card is new and starts from an empty one. */
export function review(cardJson: string | null, correct: boolean, now = new Date()): Card {
  const card = cardJson ? revive(cardJson) : createEmptyCard(now)
  return scheduler.next(card, now, correct ? Rating.Good : Rating.Again).card
}
