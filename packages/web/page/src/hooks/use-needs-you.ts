import { useEffect, useMemo } from 'react'
import { shallowEqual } from 'react-redux'

import { coreApi, type Question } from '../core-client/core-api'
import type { Failure } from '../core-client/core-client'
import { type RootState, useAppDispatch, useAppSelector } from '../core-client/store'
import { addedNeeds, type ShownNeed } from '../domain/added-needs'
import type { Added } from '../domain/contributions'

export type Needs = { rows: ShownNeed[]; isRead: boolean; problem?: Failure }

export const useNeedsYou = (queries: Added<{ query: string }>[]): Needs => {
  const dispatch = useAppDispatch()
  const asked = JSON.stringify(queries.map(({ plugin, query }) => [plugin, query]))
  const pairs = useMemo(() => JSON.parse(asked) as [string, string][], [asked])
  const questions = useMemo((): Question[] => pairs.map(([plugin, query]) =>
    ({ method: 'request', params: { name: query, address: `${plugin}:needs-you` }, isAlwaysStale: true })), [pairs])

  useEffect(() => {
    const watched = questions.map(question => dispatch(coreApi.endpoints.ask.initiate(question)))
    return () => watched.forEach(one => one.unsubscribe())
  }, [questions, dispatch])

  const heldOf = (state: RootState) => questions.map(question => coreApi.endpoints.ask.select(question)(state).data)
  const answers = useAppSelector(state => heldOf(state).map(held => held?.answer), shallowEqual)
  const problem = useAppSelector(state => heldOf(state).find(held => held?.problem)?.problem)
  const isRead = useAppSelector(state => heldOf(state).every(held => held !== undefined))
  const rows = addedNeeds(answers.map((value, index) => ({ plugin: pairs[index]![0], value })))

  return { rows, isRead, problem }
}
