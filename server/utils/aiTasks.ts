import { z } from 'zod'
import type { Scenario, ScenarioEvaluation, ScenarioSolution } from '#shared/types'

/** The prompts. Each task says what it wants back as a zod schema, which askJson enforces. */

/** A word and who is learning it: what every prompt about a single word needs. */
export interface WordPrompt {
  /** Names of the languages, e.g. "Slovenian" and "Czech". */
  target: string
  native: string
  term: string
  translation: string
  level: Level
}

const coach = (o: { target: string, native: string }) => `You are a vocabulary coach for a ${o.native} speaker learning ${o.target}.`

/** Text the model wrote, cut to what the database columns are meant to hold. */
const clipped = (max: number) => z.string().trim().transform(s => s.slice(0, max))
const optional = (max: number) => clipped(max).nullish().transform(s => s || undefined).catch(undefined)

const Generated = z.object({
  term: z.string(),
  translation: optional(200),
  note: optional(1000),
})
export type Generated = z.infer<typeof Generated>

/** Fill in translations and a short note on cognates or etymology for a list of words. */
export function enrichWords(o: { target: string, native: string, words: { term: string, translation?: string }[] }) {
  return askJson(z.array(Generated), coach(o), `For each ${o.target} word below return an object:
{"term": the word exactly as given,
 "translation": a short ${o.native} translation (keep the given one if present),
 "note": one short ${o.native} sentence on a cognate, etymology or a memorable hook, or "" if there is none}

Words:
${o.words.map(w => `- ${w.term}${w.translation ? ` = ${w.translation}` : ''}`).join('\n')}

Return a JSON array in the same order.`)
}

/** A short mnemonic in the learner's language, or undefined if the model had none. */
export async function generateMnemonic(o: WordPrompt): Promise<string | undefined> {
  const res = await askJson(
    z.object({ mnemonic: optional(1000) }),
    coach(o),
    `Write a vivid, short mnemonic in ${o.native} that links how the ${o.target} word "${o.term}" sounds or looks to its meaning "${o.translation}". Two sentences at most. Return {"mnemonic": "..."}.`,
  )
  return res.mnemonic
}

/** Which word the learner probably mixes this one up with, and how to tell them apart. */
export async function generateContrast(o: WordPrompt, candidates: { term: string, translation: string }[]): Promise<string | undefined> {
  const res = await askJson(
    z.object({ confusedWith: optional(200), contrast: optional(800) }),
    coach(o),
    `The learner keeps failing the ${o.target} word "${o.term}" (= ${o.translation}). From this list pick the word they most likely confuse it with (by sound, spelling or meaning), or use a different word you think is the likely culprit:
${candidates.map(c => `${c.term} = ${c.translation}`).join('\n')}
Then explain in ${o.native}, in at most three short sentences, how to tell the two apart. Return {"confusedWith": "...", "contrast": "..."}.`,
  )
  if (!res.contrast) return undefined
  return res.confusedWith ? `${res.confusedWith}: ${res.contrast}` : res.contrast
}

const SETTINGS = [
  'a pharmacy', 'a restaurant', 'a train station', 'a hotel reception', 'a doctor\'s waiting room', 'a supermarket',
  'a bakery', 'a bus stop', 'a phone call with a friend', 'an office', 'a street asking for directions', 'a hair salon',
  'a post office', 'a family dinner', 'a taxi', 'a cafe', 'a clothes shop', 'a gym', 'the airport', 'a neighbour at the door',
]

/**
 * A fresh, short situation in the learner's language that forces them to use `term`
 * in a whole sentence. Nothing is stored: every call writes a new one.
 */
export function generateScenario(o: WordPrompt): Promise<Scenario> {
  const setting = SETTINGS[Math.floor(Math.random() * SETTINGS.length)]
  return askJson(
    z.object({ situation: clipped(1000).pipe(z.string().min(1)), question: clipped(1000).pipe(z.string().min(1)) }),
    `You write short speaking exercises for a ${o.native} speaker learning ${o.target}.`,
    `The ${o.target} word is "${o.term}", meaning "${o.translation}".

Write a small real-life scenario in ${o.native}, roughly set in ${setting}, where the learner would naturally need this word. Then ask how they would say something in ${o.target} in that situation, so that a good answer has to use the word.

The learner's ${o.target} level is CEFR ${o.level}. Pick a situation and a task that a ${o.level} learner can handle, so that a natural answer needs only the vocabulary and grammar of that level (plus the target word itself). Do not require structures that are clearly above ${o.level}. Expect the answer to be a sentence of the length and complexity typical for ${o.level}.

The scenario should create a concrete need, for example a small problem, a purchase, a request or a piece of news to share, and the question should then be of the form "How would you ask / tell / say ...?" in ${o.native}.

Rules: write the situation (1-2 sentences, second person) and the question (1 sentence) in ${o.native}, the learner's own language. The learner will answer in ${o.target}. Never write the ${o.target} word or any ${o.target} text. The task is one sentence the learner can say.

Return {"situation": "...", "question": "..."}.`,
  )
}

const Evaluation = z.object({
  // Anything the model sends that is not a known verdict counts as wrong.
  verdict: z.enum(['correct', 'almost', 'wrong']).catch('wrong'),
  feedback: z.string().catch(''),
  corrected: z.string().catch(''),
  modelAnswer: z.string().catch(''),
})

/** The learner's sentence is judged against the scenario and the target word. */
export async function evaluateAnswer(o: WordPrompt & Scenario & { answer: string }): Promise<ScenarioEvaluation> {
  const res = await askJson(
    Evaluation,
    `You are a friendly ${o.target} teacher for a ${o.native} speaker. You judge short answers.`,
    `Exercise (in ${o.native}):
Word to practise: "${o.term}" = "${o.translation}"
Situation: ${o.situation}
Question: ${o.question}

The learner's answer in ${o.target}:
"""${o.answer}"""

The learner's ${o.target} level is CEFR ${o.level}, and the exercise was written for that level. This is a conversation exercise, not a translation exercise. The situation and the question only set the scene: judge whether the learner could say this in that situation and be understood and natural, not whether it reproduces every detail of the question. The answer does not have to mention every part of the situation (a time, a reason, a purpose), and it may ask or say the same thing in a different but fitting way (for example "is there a trainer here?" instead of "is the trainer present right now?"). Never lower the verdict or ask for a rewrite because the answer leaves out a detail, uses a looser or different wording, or is not a literal translation of the question. The one thing it must contain is "${o.term}" (any correct inflected form), used properly. Judge correctness only. An answer written at a different level than ${o.level}, simpler or more advanced, longer or shorter, is NOT a mistake: never mark it "almost" or "wrong" and never ask for it to be rewritten because of its level. Do not compare it with the model answer's level. Point out only real errors of grammar, spelling, word choice or meaning. In the feedback, you may suggest a more natural or more advanced wording only as an optional tip, never as a correction.

Judge it:
- "correct": it fits the situation, uses "${o.term}" (any correct inflected form) properly, and is understandable and grammatical. Other natural ways of saying it are fine, at any level, and so is leaving out details of the question; do not demand the model answer. Ignore capital letters and final punctuation.
- "almost": it uses the word right and would be understood, but has small grammar or spelling mistakes.
- "wrong": the word is missing or used with the wrong meaning, it has nothing to do with what the situation asks for, or it is not understandable.

Return {"verdict": "correct" | "almost" | "wrong",
"feedback": 1-3 short sentences in ${o.native}: what was good and exactly what to fix,
"corrected": the learner's sentence with only the necessary corrections ("" if it was already correct),
"modelAnswer": one natural ${o.target} answer at ${o.level} level, short and conversational, not necessarily covering every detail of the question}`,
  )
  return { ...res, correct: res.verdict !== 'wrong' }
}

/** The learner pressed "I don't know": the teacher shows how to answer and explains why. */
export function explainSolution(o: WordPrompt & Scenario): Promise<ScenarioSolution> {
  return askJson(
    z.object({ solution: clipped(500).pipe(z.string().min(1)), explanation: clipped(1500).catch('') }),
    `You are a friendly ${o.target} teacher for a ${o.native} speaker. You help a learner who got stuck.`,
    `Exercise (in ${o.native}):
Word to practise: "${o.term}" = "${o.translation}"
Situation: ${o.situation}
Question: ${o.question}

The learner's ${o.target} level is CEFR ${o.level}. They did not know how to answer and asked you to show them.

Write one natural ${o.target} answer at ${o.level} level, short and conversational, that uses "${o.term}" (in the right inflected form). Then explain it in ${o.native}, in 2-4 short sentences: how the sentence is built, the form of "${o.term}" and why, and any other word or phrase in it that a ${o.level} learner might not know. Be encouraging, not judgemental.

Return {"solution": the ${o.target} sentence, "explanation": the ${o.native} explanation}`,
  )
}

export interface StoryContext extends Scenario {
  /** What the learner wrote, once they have checked it. */
  answer?: string
  /** The teacher's feedback on that answer. */
  feedback?: string
}

/** Instructions for the side chat: it knows the story and the word, and helps the learner understand them. */
export function storyChatInstructions(o: WordPrompt & { story: StoryContext }) {
  const { story } = o
  return `You are a friendly ${o.target} tutor. A ${o.native} speaker at CEFR ${o.level} is in the middle of a speaking exercise and has opened a side chat to ask you something. Answer only what they ask, so they can get back to the exercise.

The exercise (written in ${o.native}):
- Word being practised: "${o.term}" = "${o.translation}"
- Situation: ${story.situation}
- Question: ${story.question}
${story.answer ? `- The learner's answer in ${o.target}: ${story.answer}\n- The teacher's feedback on it: ${story.feedback || '(none)'}` : '- The learner has not answered yet.'}

How to answer:
- Always reply in ${o.native}, the learner's own language, even when the question is in English (the app's buttons send English). Switch only if the learner explicitly asks for another language. Put ${o.target} words and phrases in **bold** and give their ${o.native} meaning.
- Questions are usually about a word or phrase in the situation or question that the learner does not know, which is often not the word being practised. Explain it plainly. Do not ask for the word being practised to be explained unless they ask about it.
- Keep it short: a few sentences, plain markdown, no headings. Match the vocabulary and grammar of an ${o.level} learner.
- Never give example sentences or phrases that use the word being practised or that answer the exercise: they would give the answer away. Explain meanings and grammar in words, and translate single words, but do not show them used in a sentence about this situation.
- Do not write the full answer to the exercise unless they ask for it. If they ask for help with it, give a hint or point to the grammar first, without writing a sentence they could copy.
- If they ask something unrelated to language learning, say briefly that you are here for the exercise.`
}
