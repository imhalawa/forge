import { describe, expect, test } from 'bun:test'

import type { Core } from '../../../packages/sdk/src'
import { replyTo } from '../src/mcp-protocol'

const requests: unknown[] = []

const core = {
  call: async (method: string) => {
    if (method === 'plugins.list') return [{ isOn: true, manifest: { agentTools: ['widget.paint@1'] } }]
    return [
      { id: 'widget.paint@1', kind: 'action', about: 'Paints a widget.', input: { type: 'object', properties: {} } },
      { id: 'widget.hide@1', kind: 'action', about: 'Not for agents.' },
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

    expect(JSON.stringify(reply)).toContain('widget_paint_1')
    expect(JSON.stringify(reply)).not.toContain('widget_hide_1')
  })

  test('an action gets an action id and the address apart from the input', async () => {
    await ask('tools/call', { name: 'widget_paint_1', arguments: { address: 'acme:1', colour: 'red' } })

    const options = { address: 'acme:1', input: { colour: 'red' }, actionId: expect.any(String) }
    expect(requests).toEqual([['widget.paint@1', options]])
  })
})
