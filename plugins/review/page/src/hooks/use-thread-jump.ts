import { useRef } from 'react'

import { nextThread, openThreads, suggestions } from '../domain/next-thread'
import type { ReviewComment, ReviewFile } from '../domain/review'

type Jump = (thread: ReviewComment) => void

const useStepThrough = (list: ReviewComment[], jump: Jump) => {
  const visited = useRef<string>(undefined)
  return () => {
    const next = nextThread(list, visited.current)
    if (!next) return
    visited.current = next.id
    jump(next)
  }
}

export const useThreadJump = (files: ReviewFile[], comments: ReviewComment[], jump: Jump) => {
  const open = openThreads(files, comments)
  const suggested = suggestions(files, comments)
  const onThread = useStepThrough(open, jump)
  const onSuggested = useStepThrough(suggested, jump)
  return { threads: open.length, onThread, suggested: suggested.length, onSuggested }
}
