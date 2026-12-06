import { createOpenAICompatible } from '@ai-sdk/openai-compatible'

/**
 * AI goes through OpenCode's OpenAI-compatible endpoint. Configure it in .env:
 *   OPENCODE_API_KEY    your API key
 *   OPENCODE_BASE_URL   default https://opencode.ai/inference/openai/v1
 *   OPENCODE_MODEL      default kimi-k2.6
 */
interface ChatResponse {
  choices?: { message?: { content?: string | null } }[]
  error?: { message?: string }
}

/** The one model every AI feature uses: story generation, judging and the side chat. */
function aiConfig() {
  const apiKey = process.env.OPENCODE_API_KEY?.trim()
  const baseUrl = process.env.OPENCODE_BASE_URL?.trim().replace(/\/$/, '')
  const model = process.env.OPENCODE_MODEL?.trim()
  if (!apiKey || !baseUrl || !model) {
    throw createError({ statusCode: 503, statusMessage: 'AI is not configured. Set OPENCODE_API_KEY, OPENCODE_BASE_URL and OPENCODE_MODEL in .env and restart the server.' })
  }
  return { apiKey, baseUrl, model }
}

/** The configured model as an AI SDK language model, for streaming. */
export function streamingModel() {
  const { apiKey, baseUrl, model } = aiConfig()
  return createOpenAICompatible({ name: 'opencode', apiKey, baseURL: baseUrl }).chatModel(model)
}

/** Ask the model for JSON. */
export async function askJson<T>(system: string, prompt: string): Promise<T> {
  const { apiKey, baseUrl, model } = aiConfig()

  let res: Response
  try {
    res = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model,
        messages: [
          { role: 'system', content: `${system}\n\nReply with a single JSON value and nothing else: no prose, no code fences.` },
          { role: 'user', content: prompt },
        ],
      }),
      signal: AbortSignal.timeout(120_000),
    })
  }
  catch (e) {
    throw createError({ statusCode: 502, statusMessage: `Could not reach the AI endpoint: ${(e as Error).message}` })
  }

  const data = await res.json().catch(() => ({})) as ChatResponse
  if (!res.ok) {
    const detail = data.error?.message ?? res.statusText
    throw createError({
      statusCode: res.status === 401 || res.status === 403 ? 503 : 502,
      statusMessage: `AI request failed (${res.status}): ${detail}`,
    })
  }
  const text = data.choices?.[0]?.message?.content
  if (!text) throw createError({ statusCode: 502, statusMessage: 'The AI returned an empty answer. Try again.' })
  return parseJson<T>(text)
}

function parseJson<T>(text: string): T {
  const t = text.trim().replace(/^```(?:json)?\s*|\s*```$/g, '')
  try {
    return JSON.parse(t) as T
  }
  catch {
    const start = t.search(/[[{]/)
    const end = Math.max(t.lastIndexOf('}'), t.lastIndexOf(']'))
    if (start >= 0 && end > start) return JSON.parse(t.slice(start, end + 1)) as T
    throw createError({ statusCode: 502, statusMessage: 'Claude returned something that is not valid JSON. Try again.' })
  }
}

export interface Generated {
  term: string
  translation?: string
  note?: string
}

/** Fill in translations and a short note on cognates or etymology for a list of words. */
export async function enrichWords(opts: {
  target: string
  native: string
  words: { term: string, translation?: string }[]
}): Promise<Generated[]> {
  const { target, native, words } = opts
  const system = `You are a vocabulary coach for a ${native} speaker learning ${target}.`
  const prompt = `For each ${target} word below return an object:
{"term": the word exactly as given,
 "translation": a short ${native} translation (keep the given one if present),
 "note": one short ${native} sentence on a cognate, etymology or a memorable hook, or "" if there is none}

Words:
${words.map(w => `- ${w.term}${w.translation ? ` = ${w.translation}` : ''}`).join('\n')}

Return a JSON array in the same order.`
  return askJson<Generated[]>(system, prompt)
}

const SETTINGS = [
  'a pharmacy', 'a restaurant', 'a train station', 'a hotel reception', 'a doctor\'s waiting room', 'a supermarket',
  'a bakery', 'a bus stop', 'a phone call with a friend', 'an office', 'a street asking for directions', 'a hair salon',
  'a post office', 'a family dinner', 'a taxi', 'a cafe', 'a clothes shop', 'a gym', 'the airport', 'a neighbour at the door',
]

export interface Scenario { situation: string, question: string }

/**
 * A fresh, short situation in the learner's language that forces them to use `term`
 * in a whole sentence. Nothing is stored: every call writes a new one.
 */
export function generateScenario(o: { target: string, native: string, term: string, translation: string, level: Level }) {
  const setting = SETTINGS[Math.floor(Math.random() * SETTINGS.length)]
  return askJson<Scenario>(
    `You write short speaking exercises for a ${o.native} speaker learning ${o.target}.`,
    `The ${o.target} word is "${o.term}", meaning "${o.translation}".

Write a small real-life scenario in ${o.native}, roughly set in ${setting}, where the learner would naturally need this word. Then ask how they would say something in ${o.target} in that situation, so that a good answer has to use the word.

The learner's ${o.target} level is CEFR ${o.level}. Pick a situation and a task that a ${o.level} learner can handle, so that a natural answer needs only the vocabulary and grammar of that level (plus the target word itself). Do not require structures that are clearly above ${o.level}. Expect the answer to be a sentence of the length and complexity typical for ${o.level}.

The scenario should create a concrete need, for example a small problem, a purchase, a request or a piece of news to share, and the question should then be of the form "How would you ask / tell / say ...?" in ${o.native}.

Rules: write the situation (1-2 sentences, second person) and the question (1 sentence) in ${o.native}, the learner's own language. The learner will answer in ${o.target}. Never write the ${o.target} word or any ${o.target} text. The task is one sentence the learner can say.

Return {"situation": "...", "question": "..."}.`,
  )
}

export interface Evaluation {
  verdict: 'correct' | 'almost' | 'wrong'
  feedback: string
  corrected: string
  modelAnswer: string
}

/** The learner's sentence is judged against the scenario and the target word. */
export function evaluateAnswer(o: {
  target: string, native: string, term: string, translation: string, level: Level,
  situation: string, question: string, answer: string,
}) {
  return askJson<Evaluation>(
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
}

export interface StoryContext {
  situation: string
  question: string
  /** What the learner wrote, once they have checked it. */
  answer?: string
  /** The teacher's feedback on that answer. */
  feedback?: string
}

/** Instructions for the side chat: it knows the story and the word, and helps the learner understand them. */
export function storyChatInstructions(o: {
  target: string, native: string, term: string, translation: string, level: Level, story: StoryContext
}) {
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
