import { combineReducers, configureStore } from '@reduxjs/toolkit'
import { useDispatch, useSelector } from 'react-redux'

import { coreApi } from './core-api'
import { feedSlice } from './feed-slice'
import { viewSlice } from './view-slice'

const reducer = combineReducers({
  [coreApi.reducerPath]: coreApi.reducer,
  feed: feedSlice.reducer,
  view: viewSlice.reducer,
})

export const makeStore = () =>
  configureStore({ reducer, middleware: defaults => defaults().concat(coreApi.middleware) })

export type RootState = ReturnType<typeof reducer>
export type AppDispatch = ReturnType<typeof makeStore>['dispatch']

export const useAppDispatch = useDispatch.withTypes<AppDispatch>()
export const useAppSelector = useSelector.withTypes<RootState>()
