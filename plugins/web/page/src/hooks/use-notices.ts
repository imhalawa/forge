import { useContext, useEffect, useState } from 'react'

import { call } from '../core-client/core-client'
import { Tick } from './use-asked'
import type { CoreEvent } from '../domain/core-event'

const NAMES = ['notice-raised', 'question-asked']

export const useNotices = (): CoreEvent[] => {
  const tick = useContext(Tick)
  const [first, setFirst] = useState<number>()
  const [notices, setNotices] = useState<CoreEvent[]>([])

  useEffect(() => {
    if (first !== undefined) return
    call<number>('events.last').then(setFirst, () => undefined)
  }, [first, tick])

  useEffect(() => {
    if (first === undefined) return
    const newestFirst = (events: CoreEvent[]) => setNotices(events.toReversed())
    call<CoreEvent[]>('events', { names: NAMES, after: first }).then(newestFirst, () => undefined)
  }, [first, tick])

  return notices
}
