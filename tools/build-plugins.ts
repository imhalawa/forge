import { existsSync, readdirSync, rmSync } from 'node:fs'
import { join, resolve } from 'node:path'

import { buildPlugin } from '../packages/plugin-builder/src/build-plugin'

const FORGE = resolve(import.meta.dir, '..')
const PLUGINS = join(FORGE, 'plugins')
const OUTPUT = join(FORGE, 'dist', 'plugins')

export const pluginNames = (): string[] =>
  readdirSync(PLUGINS).filter(name => existsSync(join(PLUGINS, name, 'manifest.json')))

export const clearBuild = (): void => rmSync(OUTPUT, { recursive: true, force: true })

export const buildPlugins = async (names = pluginNames(), outputFolder = OUTPUT): Promise<string> => {
  await Promise.all(names.map(name => buildPlugin(join(PLUGINS, name), join(outputFolder, name))))
  return outputFolder
}

if (import.meta.main) {
  const names = process.argv.length > 2 ? process.argv.slice(2) : pluginNames()
  await buildPlugins(names)
  console.log(`built ${names.join(', ')}`)
}
