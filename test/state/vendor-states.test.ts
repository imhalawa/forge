import { expect, test } from 'claude-code/testing'

import { stateReader, UNMAPPED, withUnmapped } from '../../src/state/vendor-states'

test('a vendor value reads as its meaning from the config, and an unknown one as unmapped, reported once per read', () => {
  const seen: string[] = []
  const read = stateReader({ github: { check: { SUCCESS: 'passed' } } }, (vendor, field, raw) => { seen.push(`${vendor} ${field} ${raw}`) })
  expect(read('github', 'check', 'SUCCESS')).toBe('passed')
  expect(read('github', 'check', 'BRAND_NEW')).toBe(UNMAPPED)
  expect(read('github', 'check', undefined)).toBe('')
  expect(seen).toEqual(['github check BRAND_NEW'])
})

test('values found without a meaning join the config as unmapped, and a mapped value is never overwritten', () => {
  const before = { github: { check: { SUCCESS: 'passed' } } }
  const after = withUnmapped(before, [{ vendor: 'github', field: 'check', raw: 'SUCCESS' }, { vendor: 'teamcity', field: 'status', raw: 'ERROR' }])
  expect(after).toEqual({ github: { check: { SUCCESS: 'passed' } }, teamcity: { status: { ERROR: UNMAPPED } } })
  expect(withUnmapped(before, [{ vendor: 'github', field: 'check', raw: 'SUCCESS' }])).toBe(before)
})
