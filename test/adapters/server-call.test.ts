import { expect, test } from 'claude-code/testing'

import { callServer, StoreRefusal } from '../../src/adapters/store'

const answer = (body: unknown, ok = true) => async () => ({ ok, text: JSON.stringify(body) })

test('a store call goes straight to the shared server socket and reads its answer', async () => {
  const seen: { url: string; socketPath: string; body: string }[] = []
  const value = await callServer(async (url, init) => { seen.push({ url, socketPath: init.socketPath, body: init.body }); return { ok: true, text: JSON.stringify({ result: { content: [{ type: 'text', text: '{"reads":2}' }] } }) } }, '/home/me/.forge/forge.sock', 'poll_now')
  expect(value).toEqual({ reads: 2 })
  expect(seen[0]?.socketPath).toBe('/home/me/.forge/forge.sock')
  expect(JSON.parse(seen[0]!.body).params).toEqual({ name: 'poll_now', arguments: {} })
})

test('a refusal from the shared server stays a refusal, so no other route can store what it refused', async () => {
  const refused = callServer(answer({ result: { content: [{ type: 'text', text: 'the write breaks schemas/registry.schema.json' }], isError: true } }), '/s', 'registry_apply')
  await expect(refused).rejects.toBeInstanceOf(StoreRefusal)
  const down = callServer(async () => { throw new Error('no socket') }, '/s', 'status')
  await expect(down).rejects.not.toBeInstanceOf(StoreRefusal)
})
