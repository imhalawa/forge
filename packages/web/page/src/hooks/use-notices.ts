import { useEffect, useMemo } from 'react'

import type { CoreEvent } from '../domain/core-event'
import { readNotices } from '../core-client/feed-slice'
import { useAppDispatch, useAppSelector } from '../core-client/store'
import { useKept } from './use-kept'

export const useNotices = (names: string[]) => {
  const dispatch = useAppDispatch()
  const ticks = useAppSelector(state => state.feed.ticks)

  useEffect(() => {
    void dispatch(readNotices(names))
  }, [ticks, names.join(), dispatch])

  const notices = useAppSelector(state => state.feed.notices)
  const since = useAppSelector(state => state.feed.since)
  const [readTo, keepReadTo] = useKept('notices-read', 0)
  const unread = notices.filter(notice => notice.id > readTo).length
  useEffect(() => {
    document.title = unread > 0 ? `(${unread}) Forge` : 'Forge'
  }, [unread])
  const fresh = useMemo(() => notices.filter(notice => notice.id > (since ?? Infinity)), [notices, since])
  const read = () => {
    const newest = notices[0]?.id ?? 0
    if (newest > readTo) keepReadTo(newest)
  }
  return { notices, fresh, readTo, read }
}
