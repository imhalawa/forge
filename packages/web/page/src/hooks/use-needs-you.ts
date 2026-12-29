import { useEffect, useMemo } from 'react'
import { shallowEqual } from 'react-redux'

import { coreApi, type Question } from '../core-client/core-api'
import { useAppDispatch, useAppSelector } from '../core-client/store'
import { addedNeeds, type AddedNeed } from '../domain/added-needs'
import type { Added } from '../domain/contributions'

export const useNeedsYou = (queries: Added<{ query: string }>[], shown: string[]): AddedNeed[] => {
  const dispatch = useAppDispatch()
  const asked = JSON.stringify(queries.map(({ plugin, query }) => [plugin, query]))
  const questions = useMemo((): Question[] => (JSON.parse(asked) as [string, string][]).map(([plugin, query]) =>
    ({ method: 'request', params: { name: query, address: `${plugin}:needs-you` }, isAlwaysStale: true })), [asked])

  useEffect(() => {
    const watched = questions.map(question => dispatch(coreApi.endpoints.ask.initiate(question)))
    return () => watched.forEach(one => one.unsubscribe())
  }, [questions, dispatch])

  const answers = useAppSelector(state =>
    questions.map(question => coreApi.endpoints.ask.select(question)(state).data?.answer), shallowEqual)

  return addedNeeds(answers, shown)
}
