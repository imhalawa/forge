import { expect, test } from 'bun:test'

import { addedNeeds } from '../page/src/domain/added-needs'

test('another plugin\'s row for an address beats the owner\'s own, and one plugin keeps all its rows', () => {
  const own = { plugin: 'agent', value: { needs: [{ address: 'agent:1', title: 'Answer' }] } }
  const tree = { plugin: 'tree', value: { needs: [
    { id: 'a 0', address: 'acme:1', title: 'Build' }, { id: 'a 1', address: 'acme:1', title: 'Ship' },
    { address: 'agent:1', title: 'List widgets', href: '#/work/acme%3A1' },
  ] } }

  expect(addedNeeds([own, tree]).map(one => one.title)).toEqual(['Build', 'Ship', 'List widgets'])
})

test('drops an answer it cannot draw, also one that links outside the page', () => {
  const bad = { plugin: 'acme', value: { needs: [{ address: 'acme:1', title: 'A', href: 'https://example.com' }] } }
  expect(addedNeeds([bad, { plugin: 'beta', value: undefined }])).toEqual([])
})
