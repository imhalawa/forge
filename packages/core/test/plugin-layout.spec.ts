import { expect, test } from 'bun:test'

import { layoutProblems } from '../../../tools/plugin-layout'

const DOMAIN_FILE = 'plugins/acme/src/domain/widget.ts'

test('a domain file may only import other domain files and the settings', () => {
  const allowed = "import { size } from './size'\nimport type { Settings } from '../settings'"
  const refused = "import { fetchWidget } from '../adapters/widget-reader'"

  expect(layoutProblems(DOMAIN_FILE, allowed)).toEqual([])
  expect(layoutProblems(DOMAIN_FILE, refused)).toEqual([`${DOMAIN_FILE}: domain may not import adapters`])
})

test('a contract may use everything but another part that is not known', () => {
  const uses = "import { readWidget } from '../store/widgets'"

  expect(layoutProblems('plugins/acme/src/contracts/read-widget.ts', uses)).toEqual([])
  expect(layoutProblems('plugins/acme/src/stuff/widget.ts', '')).toHaveLength(1)
})

test('a file name says what is in it', () => {
  expect(layoutProblems('plugins/acme/src/domain/types.ts', '')).toHaveLength(1)
  expect(layoutProblems('packages/core/src/index.ts', '')).toEqual([])
})
