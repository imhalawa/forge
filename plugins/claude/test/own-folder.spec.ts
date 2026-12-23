import { expect, test } from 'bun:test'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { makeOwnFolder } from '../own-folder'

test('makes the folder for your own skills and hooks once, and leaves yours alone', () => {
  const forge = mkdtempSync(join(tmpdir(), 'acme-forge-'))
  const hooks = join(makeOwnFolder(forge), 'hooks', 'hooks.json')
  writeFileSync(hooks, 'mine')
  makeOwnFolder(forge)

  const kept = readFileSync(hooks, 'utf8')
  const hasSkills = existsSync(join(forge, 'claude', 'skills'))
  rmSync(forge, { recursive: true })
  expect(kept).toBe('mine')
  expect(hasSkills).toBe(true)
})
