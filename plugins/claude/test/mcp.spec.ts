import { describe, expect, test } from 'bun:test'

import type { Core } from '../../../packages/sdk/src'
import { replyTo } from '../src/mcp-protocol'

const requests: unknown[] = []

const core = {
  call: async (method: string) => {
    if (method === 'plugins.list') return [{ isOn: true, manifest: { agentTools: ['paint-widget'] } }]
    return [
      { id: 'paint-widget', kind: 'action', about: 'Paints a widget.', input: { type: 'object', properties: {} } },
      { id: 'hide-widget', kind: 'action', about: 'Not for agents.' },
    ]
  },
  request: async (contract: string, options: unknown) => {
    requests.push([contract, options])
    return {}
  },
} as unknown as Core

const ask = (method: string, params: object) => replyTo(core, JSON.stringify({ id: 1, method, params }))

describe('mcp server', () => {
  test('lists only the contracts an installed plugin gives to agents', async () => {
    const reply = await ask('tools/list', {})

    expect(JSON.stringify(reply)).toContain('paint-widget')
    expect(JSON.stringify(reply)).not.toContain('hide-widget')
  })

  test('an action gets an action id and the address apart from the input', async () => {
    await ask('tools/call', { name: 'paint-widget', arguments: { address: 'acme:1', colour: 'red' } })

    const options = { address: 'acme:1', input: { colour: 'red' }, actionId: expect.any(String) }
    expect(requests).toEqual([['paint-widget', options]])
  })
})
