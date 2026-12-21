import type { Database } from 'bun:sqlite'
import { readdirSync, readFileSync, renameSync, statSync } from 'node:fs'
import { join } from 'node:path'

import { isObject } from '../scripts/json'
import type { Registry } from '../scripts/registry'
import { inTransaction, saveRun } from './store'

const IMPORTED_SUFFIX = '.imported'
const JSON_SUFFIX = '.json'
const MOVED_OR_HELD_ELSEWHERE: readonly unknown[] = ['ENOENT', 'EPERM', 'EBUSY', 'EACCES']

function readImportable(path: string): { registry: Registry; modifiedAt: number } | null {
  try {
    const registry: unknown = JSON.parse(readFileSync(path, 'utf8'))
    const modifiedAt = statSync(path).mtimeMs / 1000
    if (!isObject(registry) || !Array.isArray(registry.lanes)) return null
    return { registry: registry as Registry, modifiedAt }
  } catch {
    return null
  }
}

function moveAside(path: string): void {
  try {
    renameSync(path, path + IMPORTED_SUFFIX)
  } catch (error) {
    if (!(error instanceof Error && 'code' in error && MOVED_OR_HELD_ELSEWHERE.includes(error.code))) throw error
  }
}

export function importJson(database: Database, directory: string): string[] {
  const imported: string[] = []
  for (const name of readdirSync(directory).sort()) {
    if (!name.endsWith(JSON_SUFFIX)) continue
    const key = name.slice(0, -JSON_SUFFIX.length)
    const path = join(directory, name)
    const found = readImportable(path)
    if (!found) continue
    const fresh = inTransaction(database, () => {
      const isNew = database.query<{ one: number }, [string]>('select 1 as one from runs where key=?').get(key) === null
      if (isNew) saveRun(database, key, found.registry, found.modifiedAt)
      return isNew
    })
    moveAside(path)
    if (fresh) imported.push(key)
  }
  return imported
}
