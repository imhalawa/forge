import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'

import { authorized, call, type Failure, toFailure } from '../core-client/core-client'

const SETTLE_MILLISECONDS = 300
const RETRY_MILLISECONDS = 3_000

export const Tick = createContext(0)

const follow = async (changed: () => void, signal: AbortSignal): Promise<void> => {
  const response = await fetch('/api/events', { headers: authorized(), signal })
  if (!response.ok || !response.body) return

  changed()
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader()
  while (true) {
    const { value, done } = await reader.read()
    if (done) return
    if (value.includes('data:')) changed()
  }
}

export const useEventTick = (): number => {
  const [tick, setTick] = useState(0)

  useEffect(() => {
    const stopper = new AbortController()
    let settling = 0
    const changed = () => {
      clearTimeout(settling)
      settling = window.setTimeout(() => setTick(before => before + 1), SETTLE_MILLISECONDS)
    }
    const keepFollowing = async () => {
      while (!stopper.signal.aborted) {
        await follow(changed, stopper.signal).catch(() => undefined)
        await new Promise(resolve => setTimeout(resolve, RETRY_MILLISECONDS))
      }
    }
    void keepFollowing()
    addEventListener('focus', changed)
    return () => {
      stopper.abort()
      removeEventListener('focus', changed)
    }
  }, [])

  return tick
}

export type Asked<Value> = { value?: Value; problem?: Failure; reload: () => Promise<void> }

export const useAsked = <Value>(method: string | undefined, params: object = {}) => {
  const tick = useContext(Tick)
  const asked = JSON.stringify([method, params])
  const latest = useRef(0)
  const [answer, setAnswer] = useState<{ asked: string; value?: Value; problem?: Failure }>()

  const reload = useCallback(async () => {
    const turn = ++latest.current
    const [name, input] = JSON.parse(asked) as [string | null, object]
    if (!name) return
    try {
      const value = await call<Value>(name, input)
      if (turn === latest.current) setAnswer({ asked, value })
    } catch (error) {
      const problem = toFailure(error)
      if (turn === latest.current) setAnswer(before => ({ asked, value: before?.value, problem }))
    }
  }, [asked])

  useEffect(() => {
    void reload()
  }, [reload, tick])

  const current = answer?.asked === asked ? answer : undefined
  return { value: current?.value, problem: current?.problem, reload }
}
