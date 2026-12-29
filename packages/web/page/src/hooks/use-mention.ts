import { type KeyboardEvent, useState } from 'react'

import { filesFor, mentionIn, withMention } from '../domain/mention'
import { useAsked } from './use-asked'

export const useMention = (address: string, draft: string, write: (text: string) => void) => {
  const typed = mentionIn(draft)
  const asked = useAsked<{ files: string[] }>(typed === undefined ? undefined : 'request',
    { name: 'read-session-files', address })
  const [marked, setMarked] = useState(0)
  const [dismissed, setDismissed] = useState<string>()
  const offered = typed === undefined || draft === dismissed ? [] : filesFor(asked.value?.files ?? [], typed)
  const current = Math.min(marked, offered.length - 1)

  const pick = (file: string) => {
    write(withMention(draft, file))
    setMarked(0)
  }
  const take = (event: KeyboardEvent): boolean => {
    if (offered.length === 0) return false
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key]
    if (step) setMarked((current + step + offered.length) % offered.length)
    else if (event.key === 'Enter' || event.key === 'Tab') pick(offered[current]!)
    else if (event.key === 'Escape') setDismissed(draft)
    else return false
    event.preventDefault()
    return true
  }
  return { offered, current, pick, take }
}
