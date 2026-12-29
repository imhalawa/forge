import { useMemo } from 'react'

import { contributionsOf } from '../domain/contributions'
import type { PluginOverview } from '../domain/plugin'

export const useContributions = (plugins: PluginOverview[]) => useMemo(() => contributionsOf(plugins), [plugins])
