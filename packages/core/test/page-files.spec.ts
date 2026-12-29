import { expect, test } from 'bun:test'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

import { readPlugin } from '../src/plugins/manifest'
import { makeFolder, makePlugin } from './fixtures'

const view = { id: 'all', title: 'All', icon: 'story', where: 'page', module: 'page/all.js' }

const read = (views: object[], files: Record<string, string>) => () => {
  const path = makePlugin(makeFolder(), 'widget', '', { contributes: { views } })
  mkdirSync(join(path, 'page'), { recursive: true })
  for (const [name, text] of Object.entries(files)) writeFileSync(join(path, name), text)
  return readPlugin(path)
}

test('reads a module and a style that are there', () => {
  const views = [{ ...view, style: 'page/styles.css' }]
  const files = { 'page/all.js': '', 'page/styles.css': '.widget { gap: 8px }' }
  expect(read(views, files)).not.toThrow()
})

test.each([
  ['a module that is missing', [view], {}, 'names page/all.js'],
  ['a module outside the folder', [{ ...view, module: '../outside.js' }], { '../outside.js': '' }, 'module'],
  ['a style that breaks the rules', [{ ...view, style: 'page/styles.css' }],
    { 'page/all.js': '', 'page/styles.css': '.widget { color: #fff }' }, 'page/styles.css has a colour literal'],
])('refuses %s', (_, views, files, reason) => {
  expect(read(views, files as Record<string, string>)).toThrow(reason)
})
