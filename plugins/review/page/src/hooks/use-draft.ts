import { useEffect, useState } from 'react'
import { type Shell } from '@imhalawa/forge-web/ui'

import { drafts } from '../domain/kept-drafts'
import { draftTexts, replyTexts } from '../domain/kept-texts'
import type { Writing } from '../domain/review'

export const useDraft = (shell: Shell, address: string) => {
  const [, setChanges] = useState(0)
  const [isRefused, setIsRefused] = useState(false)
  const writing = drafts.of(address)

  useEffect(() => shell.unsaved(() => draftTexts.hasAny() || replyTexts.hasAny()), [shell])
  useEffect(() => () => drafts.leave(address), [address])

  const redraw = () => setChanges(before => before + 1)
  const close = () => {
    drafts.close(address)
    setIsRefused(false)
    redraw()
  }
  const write = (next?: Writing) => {
    if (!next) return close()
    if (drafts.of(address) && draftTexts.of(address).trim()) return setIsRefused(true)
    drafts.open(address, next)
    redraw()
  }
  const type = (text: string) => draftTexts.keep(address, text)

  return { writing, isRefused, write, type, close }
}
