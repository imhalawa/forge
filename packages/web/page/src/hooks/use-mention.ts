import { type KeyboardEvent, useState } from 'react'

import { commandIn, commandsFor, filesFor, mentionIn, withMention } from '../domain/mention'
import { useAsked } from './use-asked'

export const useMention = (address: string, draft: string, write: (text: string) => void) => {
  const typed = mentionIn(draft)
  const asked = useAsked<{ files: string[] }>(typed === undefined ? undefined : 'request',
    { name: 'read-session-files', address })
  const command = commandIn(draft)
  const listed = useAsked<{ commands: { name: string }[] }>(command === undefined ? undefined : 'request',
    { name: 'read-session-commands', address })
  const [marked, setMarked] = useState(0)
  const [dismissed, setDismissed] = useState<string>()
  const commands = command === undefined ? []
    : commandsFor(listed.value?.commands.map(({ name }) => name) ?? [], command)
  const files = typed === undefined ? [] : filesFor(asked.value?.files ?? [], typed)
  const offered = draft === dismissed ? [] : [...commands, ...files]
  const current = Math.min(marked, offered.length - 1)

  const pick = (choice: string) => {
    write(command === undefined ? withMention(draft, choice) : `${choice} `)
    setMarked(0)
  }
  const take = (event: KeyboardEvent): boolean => {
    if (offered.length === 0) return false
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key]
    if (step) setMarked((current + step + offered.length) % offered.length)
    else if (event.key === 'Enter') pick(offered[current]!)
    else if (event.key === 'Escape') setDismissed(draft)
    else return false
    event.preventDefault()
    return true
  }
  return { offered, current, pick, take }
}
