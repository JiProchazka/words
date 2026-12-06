import type { Scenario } from '#shared/types'

/** Write a fresh scenario for the word. Not stored. */
export default defineEventHandler(async (event): Promise<Scenario> => {
  const { prompt } = await loadWordPrompt(event)
  return generateScenario(prompt)
})
