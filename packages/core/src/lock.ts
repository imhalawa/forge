import { readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const isAlive = (processId: number): boolean => {
  try {
    process.kill(processId, 0)
    return true
  } catch {
    return false
  }
}

const tryLock = (path: string): boolean => {
  try {
    writeFileSync(path, String(process.pid), { flag: 'wx' })
    return true
  } catch {
    return false
  }
}

export const takeLock = (folder: string): (() => void) | undefined => {
  const path = join(folder, 'core.lock')
  const release = () => rmSync(path, { force: true })
  if (tryLock(path)) return release

  const holder = Number(readFileSync(path, 'utf8'))
  if (holder > 0 && isAlive(holder)) return undefined

  release()
  return tryLock(path) ? release : undefined
}
