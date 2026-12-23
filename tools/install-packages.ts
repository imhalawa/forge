import { existsSync } from 'node:fs'
import { join, resolve } from 'node:path'

const FORGE = resolve(import.meta.dir, '..')
const LINKED_SDK = join(FORGE, 'node_modules', '@imhalawa', 'forge-sdk')

export const installPackages = async (): Promise<void> => {
  if (existsSync(LINKED_SDK)) return
  const program = Bun.spawn(['bun', 'install', '--frozen-lockfile'], {
    cwd: FORGE,
    stdout: 'ignore',
    stderr: 'inherit',
  })
  const exitCode = await program.exited
  if (exitCode !== 0) throw new Error('The packages could not be installed.')
}
