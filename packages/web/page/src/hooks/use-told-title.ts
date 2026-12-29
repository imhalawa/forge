import { useSyncExternalStore } from 'react'

import { titles } from '../domain/shell-stores'

export const useToldTitle = (key: string | undefined, usual: string): string =>
  useSyncExternalStore(titles.subscribe, () => (key ? titles.get(key) : undefined)) ?? usual
