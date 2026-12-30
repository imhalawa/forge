import { expect, test } from 'bun:test'

import { readQuietBuilds } from '../src/adapters/quiet-builds'
import { rowsOf } from '../src/queries/read-tree-rows'
import { run, SETTINGS } from './fixtures'
import { madeUpCore } from './made-up-core'

const BUILDING = { subTask: 'ACME-2', state: 'building', runner: { kind: 'session' as const, id: 'claude:one' } }

const lookFor = async (state: string) => {
  const built = run(BUILDING)
  const { context } = madeUpCore(built.record, { 'read-session': () => ({ state }) })
  const quiet = await readQuietBuilds(context.core, built.record)
  return rowsOf(built, 'ACME-2', SETTINGS, quiet)[0]?.state
}

test('a build reads as being built only while its session works', async () => {
  expect(await lookFor('working')).toBe('Being built')
  expect(await lookFor('idle')).toBe('Builder is idle')
  expect(await lookFor('waiting')).toBe('Builder needs you')
  expect(await lookFor('gone')).toBe('Builder has stopped')
})
