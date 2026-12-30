import { expect, test } from 'bun:test'

import { hunksOf, questionOf } from '../page/src/domain/revert'
import { revertWith } from '../page/src/hooks/use-revert'

const patch = [
  'diff --git a/src/widget.ts b/src/widget.ts',
  '--- a/src/widget.ts',
  '+++ b/src/widget.ts',
  '@@ -1,3 +1,3 @@',
  ' one',
  '-two',
  '+TWO',
  ' three',
  '@@ -10,3 +10,2 @@ class Widget',
  ' ten',
  '-eleven',
  ' twelve',
  '',
].join('\n')

const file = { path: 'src/widget.ts', state: 'changed', isStaged: false, version: 'v1', patch }

test('each hunk knows its range and where its change ends', () => {
  expect(hunksOf(patch)).toEqual([
    { range: '@@ -1,3 +1,3 @@', from: 2, to: 2, after: 2, changed: ['-two', '+TWO'] },
    { range: '@@ -10,3 +10,2 @@', from: 11, to: 11, after: 10, changed: ['-eleven'] },
  ])
})

test('the confirm names the file and the lines it discards', () => {
  const { title, text } = questionOf(file, hunksOf(patch)[0])

  expect(title).toBe('Revert one change in src/widget.ts')
  expect(text).toContain('src/widget.ts, line 2')
  expect(text).toContain('-two\n+TWO')
  expect(text).not.toContain('staged')
})

test('the confirm says what happens to new, deleted and staged files', () => {
  expect(questionOf({ ...file, state: 'added' }).text).toContain('will be deleted')
  expect(questionOf({ ...file, state: 'deleted' }).text).toContain('brought back')
  expect(questionOf({ ...file, isStaged: true }).text).toContain('removed from the staged changes')
})

test('nothing is reverted unless the confirm is answered with yes', async () => {
  const sent: unknown[] = []
  const change = async (name: string, input: object) => sent.push([name, input]) > 0
  const answered = (answer?: 'yes') => revertWith({ confirm: async () => answer }, change)

  expect(await answered()(file)).toBe(false)
  expect(sent).toEqual([])

  await answered('yes')(file, hunksOf(patch)[1])
  const input = { path: 'src/widget.ts', version: 'v1', isStaged: false, hunk: '@@ -10,3 +10,2 @@' }
  expect(sent).toEqual([['revert-change', input]])
})
