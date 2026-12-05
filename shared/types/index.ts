export type Format = 'choice' | 'recall' | 'cloze' | 'typed' | 'scenario'

/** Difficulty ladder: a new word has to pass each format in order. */
export const LADDER: Format[] = ['choice', 'recall', 'cloze', 'typed', 'scenario']

export interface SentenceDTO {
  id: number
  wordId: number
  text: string
  gap: string
  translation: string | null
  source: 'user' | 'ai'
}

export interface WordDTO {
  id: number
  deckId: number
  term: string
  translation: string
  note: string | null
  mnemonic: string | null
  contrast: string | null
  stage: number
  graduated: boolean
  introducedAt: number | null
  due: number | null
  failures: number
  leech: boolean
  sentences: SentenceDTO[]
}

export type PlanStatus = 'done' | 'on-track' | 'tight' | 'unrealistic' | 'overdue' | 'no-deadline'

export interface Plan {
  total: number
  newCount: number
  inProgress: number
  graduated: number
  dueCount: number
  leechCount: number
  introducedToday: number
  daysLeft: number | null
  dailyTarget: number
  remainingToday: number
  status: PlanStatus
  message: string
}

export interface DeckDTO {
  id: number
  name: string
  targetLang: string
  nativeLang: string
  deadline: string | null
  createdAt: number
}

export interface DeckWithPlan extends DeckDTO {
  plan: Plan
}

export interface SessionItem {
  word: WordDTO
  /** Three wrong translations for the recognition format. */
  distractors: string[]
}

export interface SessionPayload {
  deck: DeckDTO
  reviews: SessionItem[]
  batch: SessionItem[]
  plan: Plan
}

export interface AnswerResult {
  stage: number
  graduated: boolean
  leech: boolean
  newlyLeech: boolean
  due: number | null
  word: WordDTO
}

export interface ScenarioEvaluation {
  verdict: 'correct' | 'almost' | 'wrong'
  correct: boolean
  feedback: string
  corrected: string
  modelAnswer: string
}
