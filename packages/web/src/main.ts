import { join } from 'node:path'

import { connectClient, followEvents } from '@imhalawa/forge-sdk/client'
import { followedNames } from './adapters/told-events'
import { startServer } from './adapters/web-server'

const [port, dataFolder = ''] = process.argv.slice(2)
const pageFolder = join(import.meta.dir, 'page')
const server = startServer({ port: Number(port), dataFolder, pageFolder, call: connectClient('web').call })
const leave = (): never => process.exit(0)

const core = connectClient('web')
let followed = ''
let stop = () => {}

const follow = async (): Promise<void> => {
  const plugins = await core.call('plugins.list', {}) as Parameters<typeof followedNames>[0]
  const names = followedNames(plugins)
  if (names.join() === followed) return

  followed = names.join()
  stop()
  stop = followEvents('web', names, ({ name, address }) => {
    server.tell(name, address)
    if (name === 'plugin-updated') void follow().catch(leave)
  }, undefined, leave)
}

await follow().catch(leave)
console.log(server.link())
process.stdin.on('end', leave).resume()
