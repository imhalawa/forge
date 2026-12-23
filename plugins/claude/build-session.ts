import { cpSync, rmSync } from 'node:fs'
import { join, resolve } from 'node:path'

import { build } from './build'

const SOURCE = join(import.meta.dir, 'session')
const OUTPUT = resolve(import.meta.dir, '..', '..', 'dist', 'claude-session')
const LEFT_BEHIND = 'tsconfig.json'

export const buildSession = async (outputFolder = OUTPUT): Promise<string> => {
  rmSync(outputFolder, { recursive: true, force: true })
  cpSync(SOURCE, outputFolder, { recursive: true, filter: path => !path.endsWith(LEFT_BEHIND) })
  await build(outputFolder)
  return outputFolder
}

if (import.meta.main) console.log(await buildSession())
