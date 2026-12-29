import { createApi } from '@reduxjs/toolkit/query/react'

import { call, type Failure, toFailure } from './core-client'
import type { AppDispatch, RootState } from './store'

export type Question = { method: string; params: object }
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

export const refreshAll = () => async (dispatch: AppDispatch, getState: () => RootState) => {
  const asked = Object.values(getState().core.queries)
  await Promise.all(asked.map(entry => entry && dispatch(refresh(entry.originalArgs as unknown as Question))))
}
