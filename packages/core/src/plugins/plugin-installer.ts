import { lstatSync, mkdirSync, mkdtempSync, readdirSync, rmSync } from 'node:fs'
import { join } from 'node:path'

import { Problem } from '@imhalawa/forge-sdk/problem'
import { readPlugin, type PluginPackage } from './manifest'

const unzip = async (parameters: string[]): Promise<string> => {
  const program = Bun.spawn(['unzip', ...parameters], { stdout: 'pipe', stderr: 'pipe' })
  const [output, complaint] = await Promise.all([
    new Response(program.stdout).text(),
    new Response(program.stderr).text(),
  ])

  const exitCode = await program.exited
  if (exitCode !== 0) throw new Problem('invalid-plugin', `The zip could not be read: ${complaint.trim()}`)
  return output
}

const pointsOutside = (entry: string): boolean =>
  entry.startsWith('/') || entry.includes('\\') || entry.split('/').includes('..')

const checkEntries = async (zipPath: string): Promise<void> => {
  const listing = await unzip(['-Z1', zipPath])
  const outside = listing.split('\n').find(pointsOutside)
  if (outside) throw new Problem('invalid-plugin', `The zip contains "${outside}", which points outside its folder.`)
}

const checkNoLinks = (folder: string): void => {
  const entries = readdirSync(folder, { recursive: true, encoding: 'utf8' })
  const link = entries.find(entry => lstatSync(join(folder, entry)).isSymbolicLink())
  if (link) throw new Problem('invalid-plugin', `The zip contains the symbolic link "${link}". Links are not allowed.`)
}

export const unpackPlugin = async (zipPath: string, pluginsFolder: string): Promise<PluginPackage> => {
  await checkEntries(zipPath)
  mkdirSync(pluginsFolder, { recursive: true })
  const folder = mkdtempSync(join(pluginsFolder, 'plugin-'))

  try {
    await unzip(['-q', zipPath, '-d', folder])
    checkNoLinks(folder)
    return readPlugin(folder)
  } catch (error) {
    rmSync(folder, { recursive: true, force: true })
    throw error
  }
}
