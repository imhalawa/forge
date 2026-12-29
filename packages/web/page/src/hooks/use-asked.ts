import { skipToken } from '@reduxjs/toolkit/query'
import { useCallback, useMemo } from 'react'

import type { Failure } from '../core-client/core-client'
import { coreApi, type Question, refresh } from '../core-client/core-api'
import { useAppDispatch } from '../core-client/store'

export type Asked<Value> = { value?: Value; problem?: Failure; reload: () => Promise<void> }

export const useAsked = <Value>(method: string | undefined, params: object = {}): Asked<Value> => {
  const dispatch = useAppDispatch()
  const asked = JSON.stringify([method, params])
  const question = useMemo((): Question | undefined => {
    const [name, input] = JSON.parse(asked) as [string | null, object]
    return name ? { method: name, params: input } : undefined
  }, [asked])
  const { held } = coreApi.useAskQuery(question ?? skipToken, {
    selectFromResult: ({ currentData }) => ({ held: currentData }),
  })
  const reload = useCallback(async () => {
    if (question) await dispatch(refresh(question))
  }, [question, dispatch])

  return { value: held?.answer as Value | undefined, problem: held?.problem, reload }
}
