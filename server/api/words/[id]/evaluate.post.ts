import { z } from 'zod'
import type { ScenarioEvaluation } from '#shared/types'

const Body = z.object({
  situation: scenarioTextSchema,
  question: scenarioTextSchema,
  answer: z.string().trim().min(1).max(500),
})

/** Send the scenario and the learner's answer back to the AI for a verdict. */
export default defineEventHandler(async (event): Promise<ScenarioEvaluation> => {
  const body = await readValidatedBody(event, Body.parse)
  const { prompt } = await loadWordPrompt(event)
  return evaluateAnswer({ ...prompt, ...body })
})
