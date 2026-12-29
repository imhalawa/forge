import { expect, test } from 'bun:test'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { buildPlugin } from '../src/build-plugin'
import { pageFilesOf } from '../src/build-page'
import { askedIn } from '../src/names-in-code'

const WIDGET = `import { useState } from 'react'
export default () => <p>{useState('Widget')[0]}</p>`

const view = { id: 'all', title: 'All', icon: 'story', where: 'page', module: 'page/widget.js' }

test('bundles a page module that reads React from the shell, without a process', async () => {
  const source = mkdtempSync(join(tmpdir(), 'forge-page-'))
  const output = join(mkdtempSync(join(tmpdir(), 'forge-built-')), 'widget')
  mkdirSync(join(source, 'page', 'src'), { recursive: true })
  writeFileSync(join(source, 'manifest.json'), JSON.stringify({ id: 'widget', contributes: { views: [view] } }))
  writeFileSync(join(source, 'page', 'src', 'widget.tsx'), WIDGET)

  await buildPlugin(source, output)

  const built = readFileSync(join(output, 'page', 'widget.js'), 'utf8')
  expect(built).toContain('forgeShared')
  expect(built).not.toContain('jsx-dev-runtime')
  expect(built).not.toContain('__CLIENT_INTERNALS')
  expect(existsSync(join(output, 'main.js'))).toBe(false)
  Object.assign(globalThis, { forgeShared: { 'react': {}, 'react/jsx-runtime': {} } })
  expect(typeof (await import(join(output, 'page', 'widget.js'))).default).toBe('function')
})

test('builds the module of a widget', () => {
  const count = { id: 'count', title: 'Count', icon: 'story', size: 1 as const, module: 'page/count.js' }

  expect(pageFilesOf({ widgets: [count] }).modules).toEqual(['page/count.js'])
})

test('counts what a view asks', () => {
  expect(askedIn("shell.useAsk<Widget>('read-widget', address)")).toEqual(['read-widget'])
  expect(askedIn("shell.act('write-widget', address)")).toEqual(['write-widget'])
})
