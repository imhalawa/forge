import { useEffect } from 'react'

import type { CoreEvent } from '../domain/core-event'
import { readHistory } from '../core-client/feed-slice'
import { useAppDispatch, useAppSelector } from '../core-client/store'

export const useHistory = (names: string[]): CoreEvent[] => {
  const dispatch = useAppDispatch()
  const ticks = useAppSelector(state => state.feed.ticks)

  useEffect(() => {
    void dispatch(readHistory(names))
  }, [ticks, names.join(), dispatch])

  return useAppSelector(state => state.feed.told)
}
