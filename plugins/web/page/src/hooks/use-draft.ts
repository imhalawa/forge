import { useEffect, useRef, useState } from 'react'

import { replyTexts } from '../domain/kept-texts'
import type { Writing } from '../domain/review'

export const useDraft = () => {
  const [writing, setWriting] = useState<Writing>()
  const [isRefused, setIsRefused] = useState(false)
  const typed = useRef('')

  useEffect(() => {
    const onLeave = (event: BeforeUnloadEvent) => {
      if (typed.current.trim() || replyTexts.hasAny()) event.preventDefault()
    }
    addEventListener('beforeunload', onLeave)
    return () => removeEventListener('beforeunload', onLeave)
  }, [])

  const close = () => {
    typed.current = ''
    setIsRefused(false)
    setWriting(undefined)
  }
  const write = (next?: Writing) => {
    if (!next) return close()
    if (writing && typed.current.trim()) return setIsRefused(true)
    typed.current = next.text
    setWriting(next)
  }
  const type = (text: string) => {
    typed.current = text
  }
  const keep = () => setWriting(before => before && { ...before, text: typed.current })

  return { writing, isRefused, write, type, keep, close }
}
