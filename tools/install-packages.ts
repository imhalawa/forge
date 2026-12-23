import { resolve } from 'node:path'

const FORGE = resolve(import.meta.dir, '..')

export const installPackages = async (): Promise<void> => {
  const program = Bun.spawn(['bun', 'install', '--frozen-lockfile'], {
    cwd: FORGE,
    stdout: 'ignore',
    stderr: 'inherit',
  })
  const exitCode = await program.exited
  if (exitCode !== 0) throw new Error('The packages could not be installed.')
}
