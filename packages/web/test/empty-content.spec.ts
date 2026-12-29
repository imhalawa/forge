import { expect, test } from 'bun:test'

import type { Contributions } from '../page/src/domain/contributions'
import { appliesTo, emptyFor, runAt } from '../page/src/domain/empty-content'

const view = (pages?: string[]) => ({ key: 'notes:list', pages }) as Contributions['views'][number]

test('a view applies everywhere unless it names its pages', () => {
  expect(appliesTo(view(), 'home')).toBe(true)
  expect(appliesTo(view(['work']), 'work')).toBe(true)
  expect(appliesTo(view(['work']), 'home')).toBe(false)
})

test('a view takes the empty content of every plugin, in plugin order', () => {
  const entries = [
    { view: 'notes:list', plugin: 'notes' },
    { view: 'other:list', plugin: 'notes' },
    { view: 'notes:list', plugin: 'other' },
  ] as Contributions['empty']

  expect(emptyFor('notes:list', entries).map(({ plugin }) => plugin)).toEqual(['notes', 'other'])
})

test('a run asks a command at the active address, or opens its own', () => {
  const command = { method: 'command' as const, name: 'add-note', address: 'acme:1' }

  expect(runAt({ command: 'add-note' }, 'acme:1')).toEqual(command)
  expect(runAt({ address: 'acme:2' }, 'acme:1')).toEqual({ method: 'open', address: 'acme:2' })
})
