import { expect, test } from 'bun:test'

import { pageProblems, webProblems } from '../../../tools/boundary-rules'

const NAMES = {
  queries: ['read-note', 'read-tree'], plugins: [{ id: 'acme', name: 'Acme Notes' }],
}
const WEB_FILE = 'packages/web/page/src/organisms/widget.tsx'
const PAGE_FILE = 'plugins/acme/page/src/organisms/widget.tsx'

test('the web names no query, event or command of a plugin', () => {
  const text = "const one = ask('read-note')\nconst tree = ask('read-tree')"

  expect(webProblems(WEB_FILE, text, NAMES)).toEqual([`${WEB_FILE}:1: names read-note of a plugin`])
})

test('the web names no plugin, in a string or in the words of the page', () => {
  const address = 'const at = `acme:${id}`'
  const words = 'const Hint = () => (\n  <p>\n    Switch on Acme Notes first.\n  </p>\n)'

  expect(webProblems(WEB_FILE, address, NAMES)).toEqual([`${WEB_FILE}:1: names an address of acme`])
  expect(webProblems(WEB_FILE, words, NAMES)).toEqual([`${WEB_FILE}:3: names the plugin Acme Notes`])
})

test('an ordinary word that is a plugin id is allowed', () => {
  expect(webProblems(WEB_FILE, "const page = 'acme'\nconst acmeNotes = 1", NAMES)).toEqual([])
})

test.each([
  ['<div role="separator" />', 'draws a separator'],
  ["<div role={'toolbar'} />", 'draws a toolbar'],
  ['<aside />', 'draws a complementary'],
  ['<hr />', 'draws a separator'],
  ['<Toolbar />', 'draws a toolbar'],
  ['<Divider></Divider>', 'draws a separator'],
])('a plugin view draws no %s', (drawn, problem) => {
  expect(pageProblems(PAGE_FILE, `const View = () => ${drawn}`)).toEqual([`${PAGE_FILE}:1: ${problem}`])
})

test('a plugin view imports the page only through its ui', () => {
  const allowed = [
    "import { Tool } from '@imhalawa/forge-web/ui'",
    "import { rows } from '../domain/rows'",
    "import type { Session } from '@imhalawa/forge-sdk/work/session'",
    "import { size } from '../../../src/domain/size'",
    '<MenuDivider />',
  ].join('\n')
  const refused = [
    "import { host } from '@imhalawa/forge-web/page/src/domain/shell-stores'",
    "export { ask } from '../../../../../packages/web/page/src/hooks/use-shell'",
    "const later = import('../../../../other/page/src/rows')",
  ].join('\n')

  expect(pageProblems(PAGE_FILE, allowed)).toEqual([])
  expect(pageProblems(PAGE_FILE, refused)).toHaveLength(3)
})
