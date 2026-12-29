import { createApi } from '@reduxjs/toolkit/query/react'

import { type Changed, isStale } from '../domain/live-changes'
import { call, type Failure, toFailure } from './core-client'
import type { AppDispatch, RootState } from './store'

export type Question = { method: string; params: object; isAlwaysStale?: boolean }
export type Held = { answer?: unknown; problem?: Failure }

const ask = async ({ method, params }: Question): Promise<{ data: Held }> => {
  try {
    return { data: { answer: await call<unknown>(method, params) } }
  } catch (error) {
    return { data: { problem: toFailure(error) } }
  }
}

export const coreApi = createApi({
  reducerPath: 'core',
  baseQuery: ask,
  keepUnusedDataFor: 0,
  refetchOnMountOrArgChange: true,
  endpoints: build => ({
    ask: build.query<Held, Question>({
      query: question => question,
      merge: (last, next) => ({ answer: next.problem ? last.answer : next.answer, problem: next.problem }),
    }),
  }),
})

export const refresh = (question: Question) => async (dispatch: AppDispatch, getState: () => RootState) => {
  await dispatch(coreApi.util.getRunningQueryThunk('ask', question))
  if (coreApi.endpoints.ask.select(question)(getState()).isUninitialized) return
  await dispatch(coreApi.endpoints.ask.initiate(question, { forceRefetch: true, subscribe: false }))
}

export const refreshStale = (changed: Changed) => async (dispatch: AppDispatch, getState: () => RootState) => {
  const asked = Object.values(getState().core.queries).map(entry => entry?.originalArgs as unknown as Question)
  const stale = asked.filter(question => question && isStale(question.params, changed, question.isAlwaysStale))
  await Promise.all(stale.map(question => dispatch(refresh(question))))
}
