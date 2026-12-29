import { expect, test } from 'bun:test'

import { addedNeeds } from '../page/src/domain/added-needs'

test('takes each need once, and none the shell already shows', () => {
  const first = { needs: [{ address: 'acme:1', title: 'A' }, { address: 'acme:2', title: 'B' }] }
  const second = { needs: [{ address: 'acme:2', title: 'C' }] }
  const needs = addedNeeds([first, second, { needs: 'no' }, undefined], ['acme:1'])

  expect(needs.map(one => one.title)).toEqual(['B'])
})
