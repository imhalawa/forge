import { expect, test } from 'bun:test'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { rulesFor } from '../src/adapters/rule-files'

const titlesFor = (path: string, ownFolder = '') => rulesFor(path, ownFolder)?.map(rule => rule.title)

test('routes files to their rules', () => {
  expect(titlesFor('/acme/src/Widget.cs')).toContain('types')
  expect(titlesFor('/acme/src/Widget.cs')).not.toContain('tests')
  expect(titlesFor('/acme/Widget.Tests/WidgetSpec.cs')).toContain('tests')
  expect(titlesFor('/acme/test/Widget.cs')).toContain('tests')
  expect(titlesFor('/acme/.editorconfig')).toEqual(['build'])
  expect(titlesFor('/acme/readme.md')).toBeUndefined()
})

test('adds the own rules after the built-in ones', () => {
  const folder = mkdtempSync(join(tmpdir(), 'acme-rules-'))
  writeFileSync(join(folder, 'widgets.md'), 'Name every Widget.')

  const titles = titlesFor('/acme/Widget.csproj', folder)

  rmSync(folder, { recursive: true })
  expect(titles).toEqual(['build', 'widgets'])
})
