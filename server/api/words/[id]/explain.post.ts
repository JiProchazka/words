import { z } from 'zod'
import type { ScenarioSolution } from '#shared/types'

const Body = z.object({
  situation: scenarioTextSchema,
  question: scenarioTextSchema,
})

/** The learner does not know how to answer the scenario: the AI shows a solution and explains it. */
export default defineEventHandler(async (event): Promise<ScenarioSolution> => {
  const body = await readValidatedBody(event, Body.parse)
  const { prompt } = await loadWordPrompt(event)
  return explainSolution({ ...prompt, ...body })
})
