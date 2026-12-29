import { expect, test } from 'bun:test'

import type { Contributions } from '../page/src/domain/contributions'
import { spotOf } from '../page/src/domain/reveal'

const containers = [
  { key: 'notes:side', where: 'left' },
  { key: 'notes:beside', where: 'right' },
] as Contributions['containers']

const view = (given: object) => ({ key: 'notes:one', ...given }) as Contributions['views'][number]

test('finds where a view is drawn', () => {
  expect(spotOf(view({ in: 'notes:side' }), containers)).toEqual({ pane: 'left', container: 'notes:side' })
  expect(spotOf(view({ in: 'notes:beside' }), containers)).toEqual({ pane: 'right', container: 'notes:beside' })
  expect(spotOf(view({ where: 'bottom' }), containers)).toEqual({ pane: 'bottom', tab: 'notes:one' })
  expect(spotOf(view({ where: 'page' }), containers)).toEqual({ pane: 'page', hash: '#/view/notes%3Aone' })
  expect(spotOf(view({ in: 'gone:side' }), containers)).toBeUndefined()
})
