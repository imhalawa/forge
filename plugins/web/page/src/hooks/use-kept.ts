import { useCallback } from 'react'

import { useAppDispatch, useAppSelector } from '../core-client/store'
import { KEPT_PREFIX, shared } from '../core-client/view-slice'

export const useShared = <Value>(name: string, first: Value) => {
  const dispatch = useAppDispatch()
  const held = useAppSelector(state => state.view[name]) as Value | undefined
  const share = useCallback((next: Value) => void dispatch(shared({ name, value: next })), [name, dispatch])
  return [held === undefined ? first : held, share] as const
}

export const useKept = <Value>(name: string, first: Value) => {
  const [value, share] = useShared(name, first)
  const keep = (next: Value) => {
    localStorage.setItem(KEPT_PREFIX + name, JSON.stringify(next))
    share(next)
  }
  return [value, keep] as const
}
