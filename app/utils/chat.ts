import type { UIMessage } from 'ai'

/** The plain text of a chat message, without its reasoning or other parts. */
export function messageText(m: UIMessage): string {
  return m.parts.map(p => (p.type === 'text' ? p.text : '')).join('')
}
