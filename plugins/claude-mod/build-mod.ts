import { cpSync, rmSync } from 'node:fs'
import { join, resolve } from 'node:path'

const FORGE = resolve(import.meta.dir, '..', '..')
const KIT = join(FORGE, 'packages', 'veneer', 'src')
const OUTPUT = join(FORGE, 'dist', 'claude-mod')
const SHIPPED = ['.claude-plugin', 'hooks', 'src']

export const buildMod = (outputFolder = OUTPUT): string => {
  rmSync(outputFolder, { recursive: true, force: true })
  for (const folder of SHIPPED) cpSync(join(import.meta.dir, folder), join(outputFolder, folder), { recursive: true })
  cpSync(KIT, join(outputFolder, 'kit'), { recursive: true })
  return outputFolder
}

if (import.meta.main) console.log(buildMod())
