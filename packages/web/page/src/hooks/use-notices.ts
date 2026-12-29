import { useEffect } from 'react'

import type { CoreEvent } from '../domain/core-event'
import { readNotices } from '../core-client/feed-slice'
import { useAppDispatch, useAppSelector } from '../core-client/store'

export const useNotices = (names: string[]): CoreEvent[] => {
  const dispatch = useAppDispatch()
  const ticks = useAppSelector(state => state.feed.ticks)

  useEffect(() => {
    void dispatch(readNotices(names))
  }, [ticks, names.join(), dispatch])

  const notices = useAppSelector(state => state.feed.notices)
  useEffect(() => {
    document.title = notices.length > 0 ? `(${notices.length}) Forge` : 'Forge'
  }, [notices.length])
  return notices
}
