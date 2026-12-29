import type { View } from '@imhalawa/forge-sdk/contributes'
import { useSyncExternalStore } from 'react'

import type { Added } from '../domain/contributions'
import { pageViews } from '../domain/shell-stores'

const NONE: Added<View>[] = []

export const usePageViews = (): Added<View>[] =>
  useSyncExternalStore(pageViews.subscribe, () => (pageViews.get('all') as Added<View>[] | undefined) ?? NONE)
