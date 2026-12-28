import { useContext, useEffect, useRef, useState } from 'react'

import { call } from '../core-client/core-client'
import type { CoreEvent } from '../domain/core-event'
import { TOLD_EVENTS } from '../domain/history'
import { Tick } from './use-asked'

const MOST_KEPT = 5_000

export const useHistory = (): CoreEvent[] => {
  const tick = useContext(Tick)
  const [events, setEvents] = useState<CoreEvent[]>([])
  const last = useRef(0)
  const isReading = useRef(false)

  useEffect(() => {
    const readOn = async () => {
      while (true) {
        const page = await call<CoreEvent[]>('events', { names: TOLD_EVENTS, after: last.current })
        const newest = page.at(-1)
        if (!newest) return
        last.current = newest.id
        setEvents(before => [...before, ...page].slice(-MOST_KEPT))
      }
    }
    if (isReading.current) return
    isReading.current = true
    readOn().catch(() => undefined).finally(() => { isReading.current = false })
  }, [tick])

  return events
}
