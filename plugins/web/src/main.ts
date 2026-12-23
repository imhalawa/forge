import { connectClient, Plugin, Problem } from '../../../packages/sdk/src'
import { join } from 'node:path'
import { startServer, type WebServer } from './server'

type Settings = { port: number }

const EVENT_NAMES = [
  'change.changed@1',
  'deploy.changed@1',
  'work.changed@1',
  'delivery.changed@1',
  'delivery.asked@1',
  'test.finished@1',
  'agent.changed@1',
  'review.sent@1',
  'review.approved@1',
  'notice@1',
  'view.changed@1',
  'core.link-added@1',
  'core.link-removed@1',
  'core.plugin-changed@1',
]

const plugin = new Plugin<Settings>('web', '1.1.0')
let server: WebServer | undefined

for (const name of EVENT_NAMES) plugin.on(name, () => server?.tell(name))

plugin
  .atStart(({ settings, dataFolder }) => {
    const client = connectClient('web')
    const pageFolder = join(import.meta.dir, 'page')
    server = startServer({ port: settings.port, dataFolder, pageFolder, call: client.call })
  })
  .atStop(() => server?.stop())
  .offer('web.link@1', ({ input }) => {
    if (!server) throw new Problem('unavailable', 'The web page is not ready yet.')
    return { url: server.link(input.about) }
  })
  .start()
