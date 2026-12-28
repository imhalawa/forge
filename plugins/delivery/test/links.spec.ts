import { expect, test } from 'bun:test'

import { keyOfTicketAddress } from '../src/domain/addresses'
import { linksOf } from '../src/domain/run-links'
import { SETTINGS, run } from './fixtures'

test('links come from the addresses in the record', () => {
  const widget = run({
    state: 'open',
    prUrl: 'https://github.com/acme/acme-api/pull/7',
    worktree: '/work/widget',
  })

  const links = linksOf(widget, SETTINGS).map(({ from, name, to }) => `${from} ${name} ${to}`)

  expect(links).toEqual([
    'jira:ACME-1 work.contains jira:ACME-2',
    'delivery:ACME-1 delivery.has-part delivery:ACME-1/S1·1',
    'jira:ACME-2 work.built-in git:/work/widget',
    'jira:ACME-2 work.delivers github:acme/acme-api/7',
    'github:acme/acme-api/7 change.built-in git:/work/widget',
  ])
})

test('a part without a pull request already says where it is built', () => {
  const links = linksOf(run({ state: 'building', worktree: '/work/widget' }), SETTINGS)

  expect(links.map(({ from, name, to }) => `${from} ${name} ${to}`)).toContain(
    'jira:ACME-2 work.built-in git:/work/widget',
  )
})

test('a ticket address gives back its key, another address does not', () => {
  expect(keyOfTicketAddress(SETTINGS, 'jira:ACME-2')).toBe('ACME-2')
  expect(keyOfTicketAddress(SETTINGS, 'git:/work')).toBeUndefined()
})
