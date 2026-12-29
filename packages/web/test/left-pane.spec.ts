import { expect, test } from 'bun:test'

import type { Contributions } from '../page/src/domain/contributions'
import { containerAfter, dockOf, pageContainer, sectionsIn, shownContainer } from '../page/src/domain/left-pane'

const ribbon = [{ left: 'notes:side', page: 'notes:all' }] as Contributions['ribbon']
const containers = [{ key: 'notes:side', where: 'left' }] as Contributions['containers']

test('a change of page picks its container, or keeps the last one', () => {
  expect(containerAfter('notes:all', 'acme:side', ribbon)).toBe('notes:side')
  expect(containerAfter('home', 'acme:side', ribbon)).toBe('acme:side')
})

test('a container that is gone leaves the one of the first ribbon item', () => {
  expect(shownContainer('notes:side', containers, ribbon)).toBe('notes:side')
  expect(shownContainer('gone:side', containers, ribbon)).toBe('notes:side')
  expect(shownContainer('gone:side', containers, [])).toBe('')
})

test('a container stacks every section put in it, in order', () => {
  const views = [
    { key: 'other:one', in: 'notes:side' },
    { key: 'notes:two', in: 'other:side' },
    { key: 'notes:three', in: 'notes:side' },
  ] as Contributions['views']

  expect(sectionsIn('notes:side', views).map(({ key }) => key)).toEqual(['other:one', 'notes:three'])
})

test('only the plugin list docks beside its page', () => {
  expect(dockOf('plugins')?.name).toBe('Plugins')
  expect(dockOf('acme:work')).toBeUndefined()
})

test('a page takes the left container holding a section for it', () => {
  const views = [{ in: 'widget:side', pages: ['widget:all'] }] as Contributions['views']
  const added = { views, containers: [{ key: 'widget:side', where: 'left' }] } as Contributions

  expect(pageContainer('widget:all', added)).toBe('widget:side')
  expect(pageContainer('acme:work', added)).toBeUndefined()
})
