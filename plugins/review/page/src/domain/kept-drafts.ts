import { type createTexts, draftTexts } from './kept-texts'
import type { Writing } from './review'

export const createDrafts = (texts: ReturnType<typeof createTexts>) => {
  const places = new Map<string, Writing>()
  const open = (address: string, writing: Writing): void => {
    places.set(address, writing)
    texts.keep(address, writing.text)
  }
  const close = (address: string): void => {
    places.delete(address)
    texts.keep(address, '')
  }
  const leave = (address: string): void => {
    const place = places.get(address)
    if (!place) return
    const text = texts.of(address)
    if (text.trim()) places.set(address, { ...place, text })
    else close(address)
  }
  return { of: (address: string): Writing | undefined => places.get(address), open, close, leave }
}

export const drafts = createDrafts(draftTexts)
