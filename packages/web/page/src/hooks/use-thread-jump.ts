import { useRef } from 'react'

import { nextThread, openThreads } from '../domain/next-thread'
import type { ReviewComment, ReviewFile } from '../domain/review'

type Jump = (thread: ReviewComment) => void

export const useThreadJump = (files: ReviewFile[], comments: ReviewComment[], jump: Jump) => {
  const visited = useRef<string>(undefined)
  const open = openThreads(files, comments)
  const onThread = () => {
    const thread = nextThread(open, visited.current)
    if (!thread) return
    visited.current = thread.id
    jump(thread)
  }
  return { threads: open.length, onThread }
}
