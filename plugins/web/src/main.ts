import { connectClient, Plugin, Problem } from '../../../packages/sdk/src'
import { join } from 'node:path'
import { startServer, type WebServer } from './server'

type Settings = { port: number }

const EVENT_NAMES = [
  'change-updated',
  'deploy-updated',
  'ticket-updated',
  'run-updated',
  'question-asked',
  'tests-finished',
  'session-updated',
  'review-sent',
  'review-approved',
  'notice-raised',
  'view-updated',
  'link-added',
  'link-removed',
  'plugin-updated',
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
  .offer('read-web-link', ({ input }) => {
    if (!server) throw new Problem('unavailable', 'The web page is not ready yet.')
    return { url: server.link(input.about) }
  })
  .start()
