import { afterAll, expect, test } from 'bun:test'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { rulesFor } from '../src/adapters/rule-files'

const folder = mkdtempSync(join(tmpdir(), 'acme-rules-'))
mkdirSync(join(folder, 'python'))
writeFileSync(join(folder, 'everywhere.md'), 'Name every Widget.')
writeFileSync(join(folder, 'python', 'types.md'), "---\npaths:\n  - '**/*.py'\n---\n# Types\n")
writeFileSync(join(folder, 'python', 'tests.md'), "---\npaths: '**/{test,tests}/**/*.py'\n---\n# Tests\n")
writeFileSync(join(folder, 'broken.md'), '---\npaths: [\n---\n# Broken\n')

afterAll(() => rmSync(folder, { recursive: true }))

const titlesFor = (path: string) => rulesFor(path, folder).map(rule => rule.title)

test('a rule counts for the files its paths name, and for every file without them', () => {
  expect(titlesFor('/acme/readme.md')).toEqual(['everywhere'])
  expect(titlesFor('/acme/src/widget.py')).toEqual(['everywhere', 'python/types'])
  expect(titlesFor('/acme/test/widget.py')).toEqual(['everywhere', 'python/tests', 'python/types'])
})

test('the text comes without its head', () => {
  expect(rulesFor('/acme/src/widget.py', folder)[1]?.text).toBe('# Types')
})

test('no folder means no rules', () => {
  expect(rulesFor('/acme/src/widget.py', join(folder, 'nowhere'))).toEqual([])
})
