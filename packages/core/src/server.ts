import { chmodSync, rmSync } from 'node:fs'

import { readMessage, toReply } from '@imhalawa/forge-sdk/message'
import { Problem } from '@imhalawa/forge-sdk/problem'
import type { Core } from './core'

const MESSAGE_BYTES = 8 * 1024 * 1024
const OWNER_ONLY = 0o600
const CLIENT_PREFIX = 'client-'
const BEAT_MILLISECONDS = 4_000

const stream = (core: Core, query: URLSearchParams): Response => {
  const names = query.get('names')?.split(',').filter(Boolean) ?? []
  if (!query.get('client') || names.length === 0) {
    return new Response('Set the "client" and "names" query parameters.', { status: 400 })
  }

  const encoder = new TextEncoder()
  let stop = (): void => undefined
  const events = new ReadableStream<Uint8Array>({
    start: listener => {
      const send = (text: string): void => listener.enqueue(encoder.encode(`${text}\n\n`))
      send(': open')
      const unfollow = core.follow(names, event => send(`data: ${JSON.stringify(event)}`))
      const beat = setInterval(() => send(': beat'), BEAT_MILLISECONDS)
      stop = () => {
        clearInterval(beat)
        unfollow()
      }
    },
    cancel: () => stop(),
  })
  return new Response(events, { headers: { 'content-type': 'text/event-stream' } })
}

const answer = async (core: Core, request: globalThis.Request): Promise<Response> => {
  const { pathname } = new URL(request.url)
  if (request.method !== 'POST' || pathname !== '/rpc') return new Response('Not found', { status: 404 })

  const text = await request.text()
  const message = readMessage(text)
  const reply = await toReply(message?.id, async () => {
    if (!message?.method) throw new Problem('invalid-input', 'The request has no "method".')

    const { client, pageKey, ...parameters } = message.params ?? {}
    if (typeof client !== 'string') throw new Problem('invalid-input', 'Set "client" to the name of the caller.')
    const isPage = core.web !== undefined && pageKey === core.web.pageKey
    const caller = { id: `${CLIENT_PREFIX}${client}`, isClient: true, isPage }
    return core.call(caller, message.method, parameters)
  })
  return Response.json(reply)
}

export const serve = (core: Core, socket: string) => {
  rmSync(socket, { force: true })
  const server = Bun.serve({
    unix: socket,
    maxRequestBodySize: MESSAGE_BYTES,
    fetch: request => {
      const { pathname, searchParams } = new URL(request.url)
      if (request.method === 'GET' && pathname === '/events') return stream(core, searchParams)
      return answer(core, request)
    },
  })
  chmodSync(socket, OWNER_ONLY)
  return server
}
