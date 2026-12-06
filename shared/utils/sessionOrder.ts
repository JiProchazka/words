export type Step = 'intro' | 'recall' | 'scenario'

export interface PlannedStep {
  wordId: number
  step: Step
}

/**
 * Order of a day's session. A new word goes intro, recall, scenario; a known word recall, scenario.
 * Words are interleaved at random, but each word's own steps stay in that order. The same
 * word is not asked twice in a row while another word is still waiting.
 */
export function planSession(words: { id: number, isNew: boolean }[], rand: () => number = Math.random): PlannedStep[] {
  const live = words.map(w => ({
    id: w.id,
    steps: (w.isNew ? ['intro', 'recall', 'scenario'] : ['recall', 'scenario']) as Step[],
    next: 0,
  }))
  const out: PlannedStep[] = []
  while (live.length) {
    const last = out.at(-1)?.wordId
    const choices = live.length > 1 ? live.filter(c => c.id !== last) : live
    const pick = choices[Math.floor(rand() * choices.length)]!
    out.push({ wordId: pick.id, step: pick.steps[pick.next]! })
    pick.next++
    if (pick.next >= pick.steps.length) live.splice(live.indexOf(pick), 1)
  }
  return out
}
