import { expect, test } from 'bun:test'

import { Turns } from '../src/domain/search-turns'

test('every item gets its turn, then it starts again', () => {
  const turns = new Turns(2)
  const keys = ['ACME-1', 'ACME-2', 'ACME-3']
  const seen = [turns.next(keys), turns.next(keys), turns.next(keys)]
  expect(seen).toEqual([['ACME-1', 'ACME-2'], ['ACME-3'], ['ACME-1', 'ACME-2']])
  expect(new Turns(2).next([])).toEqual([])
})
