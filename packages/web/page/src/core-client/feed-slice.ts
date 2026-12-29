import { createSlice, type PayloadAction } from '@reduxjs/toolkit'

import { call } from './core-client'
import type { CoreEvent } from '../domain/core-event'
import type { AppDispatch, RootState } from './store'

const MOST_KEPT = 5_000
const MOST_NOTICES = 50

type Feed = {
  ticks: number
  names: string[]
  told: CoreEvent[]
  notices: CoreEvent[]
  since?: number
}

const initialState: Feed = { ticks: 0, names: [], told: [], notices: [] }

export const feedSlice = createSlice({
  name: 'feed',
  initialState,
  reducers: {
    ticked: state => {
      state.ticks += 1
    },
    followed: (state, { payload }: PayloadAction<string[]>) => {
      if (state.names.join() === payload.join()) return
      state.names = payload
      state.told = []
    },
    heard: (state, { payload }: PayloadAction<CoreEvent[]>) => {
      state.told = [...state.told, ...payload].slice(-MOST_KEPT)
    },
    startedAt: (state, { payload }: PayloadAction<number>) => {
      state.since ??= payload
    },
    noticed: (state, { payload }: PayloadAction<CoreEvent[]>) => {
      state.notices = payload
    },
  },
})

export const { ticked, followed, heard, startedAt, noticed } = feedSlice.actions

let isReading = false

export const readHistory = (names: string[]) => async (dispatch: AppDispatch, getState: () => RootState) => {
  dispatch(followed(names))
  if (isReading) return
  isReading = true
  try {
    while (true) {
      const { names: wanted, told } = getState().feed
      const page = await call<CoreEvent[]>('events', { names: wanted, after: told.at(-1)?.id ?? 0 })
      if (getState().feed.names !== wanted) continue
      if (page.length === 0) return
      dispatch(heard(page))
    }
  } catch {
    return
  } finally {
    isReading = false
  }
}

export const readNotices = (names: string[]) => async (dispatch: AppDispatch, getState: () => RootState) => {
  try {
    if (getState().feed.since === undefined) dispatch(startedAt(await call<number>('events.last')))
    dispatch(noticed(await call<CoreEvent[]>('events.notices', { names, limit: MOST_NOTICES })))
  } catch {
    return
  }
}
