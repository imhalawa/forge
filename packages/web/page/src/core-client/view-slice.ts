import { createSlice, type PayloadAction } from '@reduxjs/toolkit'

export const KEPT_PREFIX = 'forge-web-'
const ACCESS_KEY = 'forge-web-key'

const readOne = (storage: Storage, name: string): [string, unknown][] => {
  try {
    return [[name.slice(KEPT_PREFIX.length), JSON.parse(storage.getItem(name)!)]]
  } catch {
    return []
  }
}

export const readKept = (storage: Storage): Record<string, unknown> => {
  const names = Array.from({ length: storage.length }, (_, at) => storage.key(at)!)
  const kept = names.filter(name => name.startsWith(KEPT_PREFIX) && name !== ACCESS_KEY)
  return Object.fromEntries(kept.flatMap(name => readOne(storage, name)))
}

export const viewSlice = createSlice({
  name: 'view',
  initialState: (): Record<string, unknown> => (globalThis.localStorage ? readKept(localStorage) : {}),
  reducers: {
    shared: (state, { payload }: PayloadAction<{ name: string; value: unknown }>) => {
      state[payload.name] = payload.value
    },
  },
})

export const { shared } = viewSlice.actions
