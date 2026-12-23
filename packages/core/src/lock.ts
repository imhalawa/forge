import { Database } from 'bun:sqlite'
import { rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const LOCK = 'core.lock'
const PROCESS_ID = 'core.pid'

const lockedDatabase = (path: string): Database | undefined => {
  const database = new Database(path)
  try {
    database.run('begin exclusive')
    return database
  } catch {
    database.close()
    return undefined
  }
}

export const takeLock = (folder: string): (() => void) | undefined => {
  const lock = lockedDatabase(join(folder, LOCK))
  if (!lock) return undefined

  const processIdPath = join(folder, PROCESS_ID)
  writeFileSync(processIdPath, String(process.pid))
  return () => {
    rmSync(processIdPath, { force: true })
    lock.close()
  }
}
