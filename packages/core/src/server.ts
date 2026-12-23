import { chmodSync, rmSync } from 'node:fs'

import { readMessage, toReply } from '@imhalawa/forge-sdk/message'
import { Problem } from '@imhalawa/forge-sdk/problem'
import type { Core } from './core'

const MESSAGE_BYTES = 8 * 1024 * 1024
const OWNER_ONLY = 0o600
const CLIENT_PREFIX = 'client-'

const answer = async (core: Core, request: globalThis.Request): Promise<Response> => {
  const { pathname } = new URL(request.url)
  if (request.method !== 'POST' || pathname !== '/rpc') return new Response('Not found', { status: 404 })

  const text = await request.text()
  const message = readMessage(text)
  const reply = await toReply(message?.id, async () => {
    if (!message?.method) throw new Problem('invalid-input', 'This is not a request.')

    const { client, ...parameters } = message.params ?? {}
    if (typeof client !== 'string') throw new Problem('invalid-input', 'Say who you are, with "client".')
    const caller = { id: `${CLIENT_PREFIX}${client}`, isClient: true }
    return core.call(caller, message.method, parameters)
  })
  return Response.json(reply)
}

export const serve = (core: Core, socket: string) => {
  rmSync(socket, { force: true })
  const server = Bun.serve({
    unix: socket,
    maxRequestBodySize: MESSAGE_BYTES,
    fetch: request => answer(core, request),
  })
  chmodSync(socket, OWNER_ONLY)
  return server
}
