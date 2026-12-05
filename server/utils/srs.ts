import { createEmptyCard, fsrs, generatorParameters, Rating, type Card } from 'ts-fsrs'

// Short-term (same-day) steps are handled by our own learning ladder,
// so FSRS only schedules day-level intervals.
const scheduler = fsrs(generatorParameters({ enable_short_term: false }))

function revive(json: string): Card {
  const c = JSON.parse(json)
  return { ...c, due: new Date(c.due), last_review: c.last_review ? new Date(c.last_review) : undefined }
}

/** First FSRS card for a word that just passed the whole ladder. */
export function graduate(now = new Date()): Card {
  return scheduler.next(createEmptyCard(now), now, Rating.Good).card
}

export function review(cardJson: string | null, correct: boolean, now = new Date()): Card {
  const card = cardJson ? revive(cardJson) : createEmptyCard(now)
  return scheduler.next(card, now, correct ? Rating.Good : Rating.Again).card
}
