/** Returns whether the key did something. */
type Handler = () => boolean

/**
 * Keyboard shortcuts for the learning cards. When a handler reports that the key did nothing, the
 * browser (or another card's handler) still gets it. Held-down keys are ignored, and so is anything
 * typed inside a dialog: the story's side chat must not answer or skip the card behind it.
 */
export function useCardKeys(handlers: { Enter?: Handler, Escape?: Handler }) {
  useEventListener(window, 'keydown', (e: KeyboardEvent) => {
    if (e.repeat || e.defaultPrevented) return
    if ((e.target as HTMLElement | null)?.closest?.('[role="dialog"]')) return
    const handler = e.key === 'Enter' ? handlers.Enter : e.key === 'Escape' ? handlers.Escape : undefined
    if (handler?.()) e.preventDefault()
  })
}

/**
 * A short pause after something new appears, during which its shortcut is not accepted yet. Without it
 * the Enter that answered one card would also be taken by the next thing on screen.
 */
export function useKeyPause(ms = 250) {
  let since = Date.now()
  return {
    restart: () => { since = Date.now() },
    over: () => Date.now() - since > ms,
  }
}
