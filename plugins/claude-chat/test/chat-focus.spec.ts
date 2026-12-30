import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const css = readFileSync(join(import.meta.dir, '../page/src/styles.css'), 'utf8')

test('the focused message box draws one outline, the box around it', () => {
  expect(css).toContain('.claude-chat .chat-field textarea:focus-visible { outline: none; }')
  expect(css).toMatch(/\.chat-send:focus-within \{[^}]*outline: /u)
})
