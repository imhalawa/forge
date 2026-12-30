import { expect, test } from 'bun:test'
import { existsSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { readPlugin } from '../../../packages/core/src/plugins/manifest'

const BUILDER = join(import.meta.dir, '../../../packages/plugin-builder/src/build-plugin.ts')

test.each([
  ['home', ['home.js', 'needs-you.js', 'styles.css']],
  ['tree', ['active.js', 'parts.js', 'widgets.css', 'task.js', 'tasks.js', 'work.css']],
  ['github', ['merged.js', 'styles.css']],
  ['claude', ['agents.js', 'steps.js', 'styles.css']],
  ['claude-chat', ['chat.js', 'styles.css']],
])('%s builds its page and is accepted', async (name, files) => {
  const output = mkdtempSync(join(tmpdir(), 'acme-widgets-'))
  try {
    const source = join(import.meta.dir, '..', '..', name)
    const building = `await (await import('${BUILDER}')).buildPlugin('${source}', '${output}')`
    await Bun.$`bun -e ${building}`.quiet()

    expect(files.filter(file => !existsSync(join(output, 'page', file)))).toEqual([])
    expect(() => readPlugin(output)).not.toThrow()
  } finally {
    rmSync(output, { recursive: true, force: true })
  }
}, 60_000)
