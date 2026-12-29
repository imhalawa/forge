import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const css = readFileSync(join(import.meta.dir, '..', 'page', 'src', 'styles.css'), 'utf8')

test('a file name gives up room only to a folder before it', () => {
  expect(css).toContain('.review .file h2 > .path-name { flex-shrink: 0; max-width: 100%; }')
  expect(css).toContain('.review .file h2 > .path-folder + .path-name { max-width: calc(100% - 3ch); }')
})
