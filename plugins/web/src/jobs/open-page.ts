import { connectClient, type PluginContext } from '@imhalawa/forge-sdk'
import { join } from 'node:path'

import { openServer } from '../adapters/open-server'
import type { Settings } from '../settings'

export const when = 'start'

export default ({ settings, dataFolder }: PluginContext<Settings>): void => {
  const client = connectClient('web')
  const pageFolder = join(import.meta.dir, 'page')
  openServer({ port: settings.port, dataFolder, pageFolder, call: client.call })
}
