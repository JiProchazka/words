import type { Level } from '../utils/levels'

export interface WordDTO {
  id: number
  deckId: number
  term: string
  translation: string
  note: string | null
  mnemonic: string | null
  contrast: string | null
  /** True until the word has been tested once. */
  isNew: boolean
  /** Tested before and due today or earlier, at any time of the day. */
  isDue: boolean
  /** When the word is next due; null while new. */
  due: number | null
  failures: number
  leech: boolean
}

export interface Plan {
  total: number
  newCount: number
  learned: number
  dueCount: number
  leechCount: number
  /** Days until the deadline, today included; null without a deadline. */
  daysLeft: number | null
}

export interface DeckDTO {
  id: number
  name: string
  /** Name of the language the deck teaches, as the user wrote it in Settings. */
  language: string
  deadline: string | null
  createdAt: number
}

export interface DeckWithPlan extends DeckDTO {
  plan: Plan
}

/** Everything that is tested today: all new words plus all words that are due. */
export interface SessionPayload {
  deck: DeckDTO
  words: WordDTO[]
  plan: Plan
}

export interface ReviewResult {
  word: WordDTO
  newlyLeech: boolean
}

/** An AI-written situation and the question the learner answers with a whole sentence. */
export interface Scenario {
  situation: string
  question: string
}

export interface ScenarioEvaluation {
  verdict: 'correct' | 'almost' | 'wrong'
  /** Whether the answer counts as right for scheduling: everything but "wrong". */
  correct: boolean
  feedback: string
  corrected: string
  modelAnswer: string
}

/** What the teacher shows after "I don't know": a model answer and how it works. */
export interface ScenarioSolution {
  solution: string
  explanation: string
}

export interface ApiKeyStatus {
  exists: boolean
  /** First characters of the key, to tell which one is active. The key itself is never stored. */
  prefix: string | null
  createdAt: number | null
}

export interface CreatedApiKey extends ApiKeyStatus {
  /** The full key. Returned once, when it is created. */
  key: string
}

/** A language the user learns, with the decks that deleting it would take along. */
export interface LearnedLanguage {
  id: number
  name: string
  level: Level
  decks: { id: number, name: string, wordCount: number }[]
}

/** The Settings page's view of a user's languages. */
export interface UserLanguages {
  /** The user's own language; null until they have set it. */
  native: string | null
  learned: LearnedLanguage[]
}
