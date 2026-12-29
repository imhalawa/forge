import { useMemo } from 'react'

import type { CoreEvent } from '../domain/core-event'
import { showsIn, toldOf } from '../domain/history'

const MOST_TOLD = 60

export const useTold = (events: CoreEvent[]) => {
  const told = useMemo(
    () => events.filter(event => showsIn(event, 'activity')).slice(-MOST_TOLD).toReversed().map(toldOf),
    [events],
  )
  return told
}
