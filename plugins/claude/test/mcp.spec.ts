import { describe, expect, test } from 'bun:test'

import type { Core } from '@imhalawa/forge-sdk'
import { replyTo } from '../src/mcp/protocol'

const requests: unknown[] = []

const core = {
  call: async (method: string) => {
    if (method === 'plugins.list') return [{ id: 'acme', isOn: true, manifest: { agentTools: ['paint-widget'] } }]
    return [
      { name: 'paint-widget', plugin: 'acme', kind: 'command', about: 'Paints a widget.' },
      { name: 'hide-widget', plugin: 'acme', kind: 'command', about: 'Not for agents.' },
    ]
  },
  request: async (name: string, options: unknown) => {
    requests.push([name, options])
    return {}
  },
} as unknown as Core

const ask = (method: string, params: object) => replyTo(core, JSON.stringify({ id: 1, method, params }))

describe('mcp server', () => {
  test('lists only what an installed plugin gives to agents', async () => {
    const reply = await ask('tools/list', {})

    expect(JSON.stringify(reply)).toContain('paint-widget')
    expect(JSON.stringify(reply)).not.toContain('hide-widget')
  })

  test('an action gets an action id and the address apart from the input', async () => {
    await ask('tools/call', { name: 'paint-widget', arguments: { address: 'acme:1', colour: 'red' } })

    const options = { address: 'acme:1', input: { colour: 'red' }, commandId: expect.any(String) }
    expect(requests).toEqual([['paint-widget', options]])
  })
})
