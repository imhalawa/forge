import { afterAll, expect, test } from 'bun:test'
import { rmSync } from 'node:fs'
import { join } from 'node:path'

import { Core } from '../src/core'
import { makeFolder, makePlugin } from './fixtures'

const folder = makeFolder()
const core = new Core(folder, join(folder, 'core.sock'))
afterAll(() => core.stop())

test('a plugin with no main.js runs with no process', async () => {
  const source = makePlugin(folder, 'widget', '')
  rmSync(join(source, 'main.js'))
  core.plugins.addFolder(source)
  core.plugins.startInstalled()

  const [listed] = core.plugins.all()
  expect(listed).toMatchObject({ id: 'widget', state: 'running' })
  expect(listed!.problem).toBeUndefined()
  expect((await core.plugins.switch('widget', false)).state).toBe('stopped')
})
