import { expect, test } from 'bun:test'

import { clock, doingNow } from '../page/src/domain/chat'

test('says what a working agent does since it last wrote', () => {
  const steps = [{ tool: 'Read', about: 'widget.ts', at: '2026-12-28T10:01:00Z' }]

  expect(doingNow(steps, '2026-12-28T10:00:00Z')).toBe('Read: widget.ts')
  expect(doingNow(steps, '2026-12-28T10:02:00Z')).toBe('Working')
  expect(doingNow([])).toBe('Working')
  expect(doingNow([{ tool: 'mcp__plugin_acme__read-widget', about: '', at: '2026-12-28T10:01:00Z' }]))
    .toBe('read-widget')
})

test('reads a time counted in seconds as the same moment in milliseconds', () => {
  expect(clock(1_800_000_000)).toBe(clock(1_800_000_000_000))
})
