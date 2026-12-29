import { useCallback } from 'react'

import { refreshStale } from '../core-client/core-api'
import { useAppDispatch } from '../core-client/store'
import { host } from '../domain/shell-stores'
import { useActions } from './use-actions'

export const useShellActions = () => {
  const dispatch = useAppDispatch()
  const refreshAll = useCallback(() => dispatch(refreshStale('everything')), [dispatch])
  return useActions(refreshAll, host.talk)
}
