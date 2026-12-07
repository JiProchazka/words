import type { DeckDTO, WordDTO } from '#shared/types'

export function toWordDTO(w: WordRow): WordDTO {
  return {
    id: w.id,
    deckId: w.deckId,
    term: w.term,
    translation: w.translation,
    note: w.note,
    mnemonic: w.mnemonic,
    contrast: w.contrast,
    isNew: w.card === null,
    isDue: w.card !== null && isDueToday(w.due),
    due: w.due?.getTime() ?? null,
    failures: w.failures,
    leech: w.leech,
  }
}

export function toDeckDTO(d: DeckRow): DeckDTO {
  return { id: d.id, name: d.name, language: d.language, deadline: d.deadline, createdAt: d.createdAt.getTime() }
}
