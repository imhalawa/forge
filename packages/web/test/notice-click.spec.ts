import { expect, test } from 'bun:test'

import { noticesAsked } from '../page/src/domain/shell-stores'
import { clicked } from '../page/src/hooks/use-desktop-notices'

test('a desktop notification about no address asks for the notices', () => {
  const opened: string[] = []
  const times = () => noticesAsked.get('bell') ?? 0
  const before = times()

  clicked(undefined, address => opened.push(address))
  clicked(undefined, address => opened.push(address))
  expect([times() - before, opened]).toEqual([2, []])

  clicked('acme:widget', address => opened.push(address))
  expect([times() - before, opened]).toEqual([2, ['acme:widget']])
})
