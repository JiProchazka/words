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
  targetLang: string
  nativeLang: string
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
