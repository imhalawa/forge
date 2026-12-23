import { expect, test } from 'bun:test'

import { startsOpen } from '../page/src/library/starts-open'

const finished = { label: 'ACME-1', tone: 'good' as const }
const part = (tone: 'good' | 'bad' | 'attention') => ({ address: 'acme:1', node: { label: 'Widget', tone } })

test('finished work starts folded, unless something inside needs a look', () => {
  expect(startsOpen(finished, [part('good')])).toBe(false)
  expect(startsOpen(finished, [part('good'), part('attention')])).toBe(true)
  expect(startsOpen({ ...finished, rows: [part('bad').node] }, [])).toBe(true)
  expect(startsOpen({ label: 'ACME-2', tone: 'active' }, [part('good')])).toBe(true)
})
