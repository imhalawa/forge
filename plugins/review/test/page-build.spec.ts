import { expect, test } from 'bun:test'
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { readPlugin } from '../../../packages/core/src/plugins/manifest'

const BUILDER = join(import.meta.dir, '../../../packages/plugin-builder/src/build-plugin.ts')
const FILES = ['review.js', 'files.js', 'styles.css', 'review.css', 'editor.worker.js', 'codicon.ttf']

test('the plugin ships its page, the editor and its worker', async () => {
  const output = mkdtempSync(join(tmpdir(), 'acme-review-'))
  try {
    const source = join(import.meta.dir, '..')
    const building = `await (await import('${BUILDER}')).buildPlugin('${source}', '${output}')`
    await Bun.$`bun -e ${building}`.quiet()
    const page = join(output, 'page')

    expect(FILES.filter(file => !existsSync(join(page, file)))).toEqual([])
    expect(() => readPlugin(output)).not.toThrow()
    const code = readdirSync(page).filter(file => file.endsWith('.js') && file !== 'editor.worker.js')
      .map(file => readFileSync(join(page, file), 'utf8'))
    expect(code.some(one => one.includes('editor.worker.js') && one.includes('import.meta.url'))).toBe(true)
  } finally {
    rmSync(output, { recursive: true, force: true })
  }
}, 60_000)
