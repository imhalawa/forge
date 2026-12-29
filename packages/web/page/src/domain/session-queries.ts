import type { Sessions } from '@imhalawa/forge-sdk/contributes'

import type { PluginOverview } from './plugin'

export const sessionQueriesOf = (plugins: PluginOverview[]): Sessions | undefined =>
  plugins.filter(plugin => plugin.state === 'running')
    .map(plugin => plugin.manifest?.contributes?.sessions)
    .find(sessions => sessions !== undefined)
