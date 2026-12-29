import { afterAll, expect, test } from 'bun:test'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const BUILD = join(import.meta.dir, '../build.ts')
const output = mkdtempSync(join(tmpdir(), 'acme-shared-'))

afterAll(() => rmSync(output, { recursive: true, force: true }))

test('the page holds every Fluent component a plugin may ask for', async () => {
  const building = `await (await import('${BUILD}')).build('${output}')`
  await Bun.$`bun -e ${building}`.quiet()
  const code = readFileSync(join(output, 'page', 'app.js'), 'utf8')
  const uses = new Map<string, number>()
  for (const [word] of code.matchAll(/(?<![\w$.])[\w$]+(?![\w$:])/g)) uses.set(word, (uses.get(word) ?? 0) + 1)
  for (const name of ['SearchBox', 'Card', 'AccordionItemProvider', 'TreeItemProvider']) {
    const id = code.match(new RegExp(`[,{]${name}:(?:\\(\\)=>)?([\\w$]+)`))?.[1]
    expect({ name, isThere: (uses.get(id ?? '') ?? 0) > 1 }).toEqual({ name, isThere: true })
  }
}, 60_000)
