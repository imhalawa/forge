import { afterAll, expect, test } from 'bun:test'

import { closeTerminals, terminalUrl } from '../src/adapters/terminal-server'

const ORIGIN = 'http://127.0.0.1:4823'

const read = (url: string, origin: string) => new Promise<string>(resolve => {
  let heard = ''
  const socket = new WebSocket(url, { headers: { origin } } as unknown as string[])
  socket.binaryType = 'arraybuffer'
  socket.onmessage = event => { heard += new TextDecoder().decode(event.data as ArrayBuffer) }
  socket.onclose = () => resolve(heard)
})

afterAll(closeTerminals)

test('a ticket opens its program once, and only for a page on this computer', async () => {
  const url = terminalUrl({ command: ['echo', 'ready'] })

  expect(await read(url, 'http://example.com')).toBe('')
  expect(await read(url, ORIGIN)).toContain('ready')
  expect(await read(url, ORIGIN)).toBe('')
})
