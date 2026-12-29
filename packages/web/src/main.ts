import { join } from 'node:path'

import { connectClient, followEvents } from '@imhalawa/forge-sdk/client'
import { TOLD_EVENTS } from './adapters/told-events'
import { startServer } from './adapters/web-server'

const [port, dataFolder = ''] = process.argv.slice(2)
const pageFolder = join(import.meta.dir, 'page')
const server = startServer({ port: Number(port), dataFolder, pageFolder, call: connectClient('web').call })
const leave = (): never => process.exit(0)

followEvents('web', TOLD_EVENTS, ({ name, address }) => server.tell(name, address), undefined, leave)
console.log(server.link())
process.stdin.on('end', leave).resume()
