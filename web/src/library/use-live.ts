import { useCallback, useEffect, useRef, useState } from 'react'

import { call, problemOf } from './api'

const READ_MS = 2_500

export const useLive = <Answer>(action: string, body: object = {}, polled: 'visible' | 'always' | 'once' = 'visible') => {
  const [answer, setAnswer] = useState<{ asked: string; value: Answer }>()
  const [problem, setProblem] = useState('')
  const [isBusy, setIsBusy] = useState(false)
  const latest = useRef(0)
  const isActing = useRef(false)
  const asked = JSON.stringify([action, body])

  const take = useCallback(async (reading: () => Promise<Answer>): Promise<boolean> => {
    const turn = ++latest.current
    try {
      const value = await reading()
      if (turn === latest.current) {
        setAnswer(before => (before?.asked === asked && JSON.stringify(before.value) === JSON.stringify(value) ? before : { asked, value }))
        setProblem('')
      }
      return true
    } catch (error) {
      if (turn === latest.current) setProblem(problemOf(error))
      return false
    }
  }, [asked])

  useEffect(() => {
    let timer = 0
    let isStopped = false
    const [name, input] = JSON.parse(asked) as [string, object]
    const read = async (isFirst = false) => {
      clearTimeout(timer)
      if (isFirst || ((!document.hidden || polled === 'always') && !isActing.current)) await take(() => call<Answer>(name, input))
      if (polled !== 'once' && !isStopped) timer = window.setTimeout(read, READ_MS)
    }
    const onShow = () => { if (!document.hidden) void read() }
    void read(true)
    if (polled !== 'once') document.addEventListener('visibilitychange', onShow)
    return () => { isStopped = true; clearTimeout(timer); document.removeEventListener('visibilitychange', onShow) }
  }, [asked, polled, take])

  const act = useCallback(async (name: string, input: object = {}) => {
    isActing.current = true
    setIsBusy(true)
    try { return await take(() => call<Answer>(name, input)) } finally { isActing.current = false; setIsBusy(false) }
  }, [take])

  return { value: answer?.asked === asked ? answer.value : undefined, problem, isBusy, act }
}
