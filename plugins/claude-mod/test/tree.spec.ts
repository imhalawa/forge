import { describe, expect, test } from 'bun:test'

import { flatten, isWebUrl, type DrawnNode } from '../src/domain/tree-rows'

const story: DrawnNode = {
  address: 'acme:ACME-1',
  node: { label: 'Widget', rows: [{ label: 'Criterion' }] },
  children: [{ address: 'acme:ACME-2', node: { label: 'Sub-task' } }],
}

describe('tree rows', () => {
  test('extra rows and children sit under their node, the last one marked', () => {
    const rows = flatten([story], {})

    expect(rows.map(row => [row.node.label, row.depth])).toEqual([['Widget', 0], ['Criterion', 1], ['Sub-task', 1]])
    expect(rows.map(row => row.last.at(-1))).toEqual([undefined, false, true])
  })

  test('a closed row hides what is under it', () => {
    expect(flatten([story], { 'acme:ACME-1': false })).toHaveLength(1)
  })

  test('only web links are opened', () => {
    expect(isWebUrl('https://example.com')).toBe(true)
    expect(isWebUrl('file:///etc/passwd')).toBe(false)
    expect(isWebUrl('-a Calculator')).toBe(false)
  })
})
