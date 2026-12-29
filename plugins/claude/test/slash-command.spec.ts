import { expect, test } from 'bun:test'

import { slashCommandIn } from '../session/src/domain/slash-command'

test('a message that starts with a slash command is run, a path or a sentence is not', () => {
  expect(slashCommandIn('/compact keep the widgets')).toEqual({ command: 'compact', args: 'keep the widgets' })
  expect(slashCommandIn('/plugin:review')).toEqual({ command: 'plugin:review', args: '' })
  expect(slashCommandIn('/home/sam/acme-api is broken')).toBeUndefined()
  expect(slashCommandIn('use /compact')).toBeUndefined()
})
