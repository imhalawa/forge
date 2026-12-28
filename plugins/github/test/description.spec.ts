import { expect, test } from 'bun:test'

import { checkDescription } from '../src/domain/description'

test('a pull request never credits an AI', () => {
  expect(() => checkDescription('Add prices', '🤖 Generated with Claude Code')).toThrow('credits an AI')
  expect(() => checkDescription('Add prices', undefined)).not.toThrow()
})
