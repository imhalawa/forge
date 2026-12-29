import { useMemo, useState } from 'react'

import { announcementsOf } from '../domain/announce'
import type { CoreEvent } from '../domain/core-event'
import { toldOf, worthTelling } from '../domain/history'
import { titleIn } from '../domain/item-name'
import type { Session } from '../domain/session'
import type { WorkItem } from '../domain/work-item'

const MOST_TOLD = 60

export const useTold = (events: CoreEvent[], items: WorkItem[], sessions: Session[]) => {
  const labels = useMemo(() => {
    const own = items.filter(item => item.id === item.address)
    return new Map([...own, ...sessions].map(({ address, node }) => [address, titleIn(node.label)] as const))
  }, [items, sessions])
  const told = useMemo(
    () => events.filter(worthTelling).slice(-MOST_TOLD).toReversed().map(event => toldOf(event, labels)),
    [events, labels],
  )
  const [openedAt] = useState(Date.now)
  const announcements = useMemo(() => announcementsOf(events, openedAt, labels), [events, openedAt, labels])
  return { told, announcements }
}
