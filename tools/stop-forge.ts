import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

import { takeLock } from '../packages/core/src/lock'
import { forgeFolder } from '../packages/sdk/src'

const WAIT_STEPS = 40
const WAIT_MILLISECONDS = 250

const isStopped = (folder: string): boolean => {
  if (!existsSync(folder)) return true
  const release = takeLock(folder)
  release?.()
  return release !== undefined
}

export const stopForge = async (folder = forgeFolder()): Promise<string> => {
  if (isStopped(folder)) return 'Forge is not running.'

  const processId = Number(readFileSync(join(folder, 'core.pid'), 'utf8'))
  process.kill(processId, 'SIGTERM')
  for (let step = 0; step < WAIT_STEPS; step += 1) {
    await Bun.sleep(WAIT_MILLISECONDS)
    if (isStopped(folder)) return 'Forge has stopped.'
  }
  throw new Error(`Forge did not stop. Its process is ${processId}.`)
}

if (import.meta.main) console.log(await stopForge())
