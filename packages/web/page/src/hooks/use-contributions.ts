import { useEffect, useMemo } from 'react'

import { contributionsOf } from '../domain/contributions'
import type { PluginOverview } from '../domain/plugin'
import { shellAdded } from '../domain/shell-stores'

export const useContributions = (plugins: PluginOverview[]) => {
  const added = useMemo(() => contributionsOf(plugins), [plugins])
  useEffect(() => shellAdded.set('all', added), [added])
  return added
}
