import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const KEY_FILE = 'key'
const KEY_BYTES = 32
const KEY_LENGTH = KEY_BYTES * 2
const OWNER_ONLY = 0o600

const savedKey = (path: string): string | undefined => {
  if (!existsSync(path)) return undefined
  const key = readFileSync(path, 'utf8').trim()
  return key.length >= KEY_LENGTH ? key : undefined
}

export const readKey = (dataFolder: string): string => {
  const path = join(dataFolder, KEY_FILE)
  const random = crypto.getRandomValues(new Uint8Array(KEY_BYTES))
  const key = savedKey(path) ?? Buffer.from(random).toString('hex')

  mkdirSync(dataFolder, { recursive: true })
  writeFileSync(path, key, { mode: OWNER_ONLY })
  chmodSync(path, OWNER_ONLY)
  return key
}
