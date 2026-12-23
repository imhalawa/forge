import { constants, Database } from 'bun:sqlite'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

import { forgeFolder } from './client'

const openReadOnly = (path: string): Database => {
  const isInUse = existsSync(`${path}-wal`)
  if (isInUse) return new Database(path, { readonly: true })

  const { href } = pathToFileURL(path)
  const flags = constants.SQLITE_OPEN_READONLY | constants.SQLITE_OPEN_URI
  return new Database(`${href}?immutable=1`, flags)
}

export const readOldStore = <Row>(select: string, ...values: (string | number)[]): Row[] => {
  const path = join(forgeFolder(), 'forge.db')
  if (!existsSync(path)) return []

  const database = openReadOnly(path)
  try {
    database.run('pragma busy_timeout = 2000')
    return database.query(select).all(...values) as Row[]
  } finally {
    database.close()
  }
}

export const readOldConfig = (name: string): unknown => {
  const path = join(forgeFolder(), 'config', name)
  return existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : undefined
}
