import { lstatSync, mkdirSync, mkdtempSync, readdirSync, rmSync } from 'node:fs'
import { join } from 'node:path'

import { Problem } from '@imhalawa/forge-sdk/problem'

type Unpacking<Read> = { into: string; prefix: string; code: string; read: (folder: string) => Read }

const unzip = async (parameters: string[], code: string): Promise<string> => {
  const program = Bun.spawn(['unzip', ...parameters], { stdout: 'pipe', stderr: 'pipe' })
  const [output, complaint] = await Promise.all([
    new Response(program.stdout).text(),
    new Response(program.stderr).text(),
  ])

  const exitCode = await program.exited
  if (exitCode !== 0) throw new Problem(code, `The zip could not be read: ${complaint.trim()}`)
  return output
}

const pointsOutside = (entry: string): boolean =>
  entry.startsWith('/') || entry.includes('\\') || entry.split('/').includes('..')

const checkEntries = async (zipPath: string, code: string): Promise<void> => {
  const listing = await unzip(['-Z1', zipPath], code)
  const outside = listing.split('\n').find(pointsOutside)
  if (outside) throw new Problem(code, `The zip contains "${outside}", which points outside its folder.`)
}

const checkNoLinks = (folder: string, code: string): void => {
  const entries = readdirSync(folder, { recursive: true, encoding: 'utf8' })
  const link = entries.find(entry => lstatSync(join(folder, entry)).isSymbolicLink())
  if (link) throw new Problem(code, `The zip contains the symbolic link "${link}". Links are not allowed.`)
}

export const unpackZip = async <Read>(zipPath: string, unpacking: Unpacking<Read>): Promise<Read> => {
  const { into, prefix, code, read } = unpacking
  await checkEntries(zipPath, code)
  mkdirSync(into, { recursive: true })
  const folder = mkdtempSync(join(into, prefix))

  try {
    await unzip(['-q', zipPath, '-d', folder], code)
    checkNoLinks(folder, code)
    return read(folder)
  } catch (error) {
    rmSync(folder, { recursive: true, force: true })
    throw error
  }
}
