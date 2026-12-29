import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const css = readFileSync(join(import.meta.dir, '../page/src/workbench.css'), 'utf8')
const layerOf = (selector: string): number =>
  Number(new RegExp(`${selector} \\{[^}]*z-index: (\\d+)`, 'u').exec(css)?.[1])

test('the chat laid over the page covers the status bar', () => {
  const chat = layerOf("\\.bench\\[data-chat='true'\\] \\.chat")

  expect(chat).toBeGreaterThan(layerOf('\\.bench > \\.status-bar'))
})
