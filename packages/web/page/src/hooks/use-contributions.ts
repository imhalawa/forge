import { useEffect, useMemo } from 'react'

import { contributionsOf } from '../domain/contributions'
import type { PluginOverview } from '../domain/plugin'
import { pageViews } from '../domain/shell-stores'

export const useContributions = (plugins: PluginOverview[]) => {
  const added = useMemo(() => contributionsOf(plugins), [plugins])
  useEffect(() => pageViews.set('all', added.views), [added])
  return added
}
