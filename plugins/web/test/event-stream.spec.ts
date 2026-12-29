import { expect, test } from 'bun:test'

import { eventStream } from '../src/adapters/event-stream'

test('tells the page what changed and where', async () => {
  const events = eventStream()
  const reader = events.open().body!.pipeThrough(new TextDecoderStream()).getReader()
  await reader.read()

  events.tell('view-updated', 'acme:widget\nnext')
  const { value } = await reader.read()

  expect(value).toBe('data: {"name":"view-updated","address":"acme:widget\\nnext"}\n\n')
  await reader.cancel()
})
