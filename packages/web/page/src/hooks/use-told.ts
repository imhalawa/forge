import { useMemo, useState } from 'react'

import { announcementsOf } from '../domain/announce'
import type { CoreEvent } from '../domain/core-event'
import { showsIn, toldOf } from '../domain/history'

const MOST_TOLD = 60

export const useTold = (events: CoreEvent[]) => {
  const told = useMemo(
    () => events.filter(event => showsIn(event, 'activity')).slice(-MOST_TOLD).toReversed().map(toldOf),
    [events],
  )
  const [openedAt] = useState(Date.now)
  const announcements = useMemo(() => announcementsOf(events, openedAt), [events, openedAt])
  return { told, announcements }
}
