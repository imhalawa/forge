import { Database } from 'bun:sqlite'
import { afterEach, expect, test } from 'bun:test'
import { existsSync, mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { readOldStore } from '../src'

const homeBefore = process.env.FORGE_HOME

const makeStore = () => {
  const folder = mkdtempSync(join(tmpdir(), 'forge-old-'))
  process.env.FORGE_HOME = folder
  const path = join(folder, 'forge.db')
  const database = new Database(path)
  database.run('pragma journal_mode = wal')
  database.run('create table runs (key text)')
  database.run("insert into runs values ('ACME-1')")
  return { database, path }
}

afterEach(() => {
  if (homeBefore === undefined) delete process.env.FORGE_HOME
  else process.env.FORGE_HOME = homeBefore
})

test('the old store is read while the old forge has it open', () => {
  const { database } = makeStore()
  expect(readOldStore('select key from runs')).toEqual([{ key: 'ACME-1' }])
  database.close()
})

test('the old store is read when the old forge is closed, and nothing is left beside it', () => {
  const { database, path } = makeStore()
  database.run('pragma wal_checkpoint(truncate)')
  database.close()
  Bun.spawnSync(['rm', '-f', `${path}-wal`, `${path}-shm`])

  expect(readOldStore('select key from runs')).toEqual([{ key: 'ACME-1' }])
  expect(existsSync(`${path}-wal`)).toBe(false)
})
