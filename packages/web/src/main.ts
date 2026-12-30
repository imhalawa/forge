import { join } from 'node:path'

import { connectClient, followEvents } from '@imhalawa/forge-sdk/client'
import { asPage } from './adapters/as-page'
import { following } from './adapters/following'
import { followedNames } from './adapters/told-events'
import { startServer } from './adapters/web-server'

const [port, dataFolder = ''] = process.argv.slice(2)
const pageFolder = join(import.meta.dir, 'page')
const leave = (): never => process.exit(0)
const pageKey = await new Promise<string>(resolve => {
  process.stdin.once('data', data => resolve(String(data).trim()))
  process.stdin.once('end', leave)
})

const core = connectClient('web')
const server = startServer({ port: Number(port), dataFolder, pageFolder, call: asPage(core.call, pageKey) })
let followed = ''
const open = following(
  (names, listener, opened) => followEvents('web', names, listener, undefined, leave, opened),
  ({ name, address }) => {
    server.tell(name, address)
    if (name === 'plugin-updated') void follow().catch(leave)
  },
)

const follow = async (): Promise<void> => {
  const plugins = await core.call('plugins.list', {}) as Parameters<typeof followedNames>[0]
  const names = followedNames(plugins)
  if (names.join() === followed) return

  followed = names.join()
  open(names)
}

await follow().catch(leave)
console.log(server.link())
process.stdin.on('end', leave).resume()
