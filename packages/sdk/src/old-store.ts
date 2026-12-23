import { Database } from 'bun:sqlite'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

import { forgeFolder } from './client'

export const readOldStore = <Row>(select: string, ...values: (string | number)[]): Row[] => {
  const path = join(forgeFolder(), 'forge.db')
  if (!existsSync(path)) return []

  const database = new Database(path, { readonly: true })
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
