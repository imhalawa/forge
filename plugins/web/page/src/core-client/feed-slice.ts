import { createSlice, type PayloadAction } from '@reduxjs/toolkit'

import { call } from './core-client'
import type { CoreEvent } from '../domain/core-event'
import { TOLD_EVENTS } from '../domain/history'
import type { AppDispatch, RootState } from './store'

const MOST_KEPT = 5_000
const NOTICE_EVENTS = ['notice-raised', 'question-asked']

type Feed = { ticks: number; told: CoreEvent[]; notices: CoreEvent[]; since?: number }

const initialState: Feed = { ticks: 0, told: [], notices: [] }

export const feedSlice = createSlice({
  name: 'feed',
  initialState,
  reducers: {
    ticked: state => {
      state.ticks += 1
    },
    heard: (state, { payload }: PayloadAction<CoreEvent[]>) => {
      state.told = [...state.told, ...payload].slice(-MOST_KEPT)
    },
    startedAt: (state, { payload }: PayloadAction<number>) => {
      state.since ??= payload
    },
    noticed: (state, { payload }: PayloadAction<CoreEvent[]>) => {
      state.notices = payload.toReversed()
    },
  },
})

export const { ticked, heard, startedAt, noticed } = feedSlice.actions

let isReading = false

export const readHistory = () => async (dispatch: AppDispatch, getState: () => RootState) => {
  if (isReading) return
  isReading = true
  try {
    while (true) {
      const after = getState().feed.told.at(-1)?.id ?? 0
      const page = await call<CoreEvent[]>('events', { names: TOLD_EVENTS, after })
      if (page.length === 0) return
      dispatch(heard(page))
    }
  } catch {
    return
  } finally {
    isReading = false
  }
}

export const readNotices = () => async (dispatch: AppDispatch, getState: () => RootState) => {
  try {
    if (getState().feed.since === undefined) dispatch(startedAt(await call<number>('events.last')))
    const after = getState().feed.since
    dispatch(noticed(await call<CoreEvent[]>('events', { names: NOTICE_EVENTS, after })))
  } catch {
    return
  }
}
