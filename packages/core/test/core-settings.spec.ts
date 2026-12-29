import { expect, test } from 'bun:test'

import { readCoreSettings, saveCoreSettings } from '../src/core-settings'
import { makeFolder } from './fixtures'

test('a port outside 1 to 65535 is refused', () => {
  const folder = makeFolder()

  for (const port of [0, -1, 65_536]) expect(() => saveCoreSettings(folder, { port })).toThrow('settings')
  saveCoreSettings(folder, { port: 1 })
  saveCoreSettings(folder, { port: 65_535 })
  expect(readCoreSettings(folder).web.port).toBe(65_535)
})
