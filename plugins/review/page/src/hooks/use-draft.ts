import { useEffect, useState } from 'react'
import { type Shell } from '@imhalawa/forge-web/ui'

import { draftTexts, replyTexts } from '../domain/kept-texts'
import type { Writing } from '../domain/review'

const DRAFT = 'draft'

export const useDraft = (shell: Shell) => {
  const [writing, setWriting] = useState<Writing>()
  const [isRefused, setIsRefused] = useState(false)

  useEffect(() => shell.unsaved(() => draftTexts.hasAny() || replyTexts.hasAny()), [shell])
  useEffect(() => () => draftTexts.keep(DRAFT, ''), [])

  const close = () => {
    draftTexts.keep(DRAFT, '')
    setIsRefused(false)
    setWriting(undefined)
  }
  const write = (next?: Writing) => {
    if (!next) return close()
    if (writing && draftTexts.of(DRAFT).trim()) return setIsRefused(true)
    draftTexts.keep(DRAFT, next.text)
    setWriting(next)
  }
  const type = (text: string) => draftTexts.keep(DRAFT, text)
  const keep = () => setWriting(before => before && { ...before, text: draftTexts.of(DRAFT) })

  return { writing, isRefused, write, type, keep, close }
}
