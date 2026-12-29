import { useSyncExternalStore } from 'react'

import { type Contributions, contributionsOf } from '../domain/contributions'
import { shellAdded } from '../domain/shell-stores'

const NONE = contributionsOf([])

export const useAdded = (): Contributions =>
  useSyncExternalStore(shellAdded.subscribe, () => (shellAdded.get('all') as Contributions | undefined) ?? NONE)

export const usePageViews = () => useAdded().views
