import { existsSync, readdirSync, rmSync } from 'node:fs'
import { join, resolve } from 'node:path'

import { buildPlugin } from '../packages/plugin-builder/src/build-plugin'
import { build as buildPage } from '../packages/web/build'

const FORGE = resolve(import.meta.dir, '..')
const PLUGINS = join(FORGE, 'plugins')
const OUTPUT = join(FORGE, 'dist', 'plugins')
const WEB_MAIN = join(FORGE, 'packages', 'web', 'src', 'main.ts')
const WEB_OUTPUT = join(FORGE, 'dist', 'web')

export const pluginNames = (): string[] =>
  readdirSync(PLUGINS).filter(name => existsSync(join(PLUGINS, name, 'manifest.json')))

export const clearBuild = (): void => {
  for (const folder of [OUTPUT, WEB_OUTPUT]) rmSync(folder, { recursive: true, force: true })
}

export const buildWeb = async (outputFolder = WEB_OUTPUT): Promise<string> => {
  const result = await Bun.build({ entrypoints: [WEB_MAIN], outdir: outputFolder, naming: 'main.js', target: 'bun' })
  if (!result.success) throw new AggregateError(result.logs, 'The web server could not be bundled.')
  await buildPage(outputFolder)
  return outputFolder
}

export const buildPlugins = async (names = pluginNames(), outputFolder = OUTPUT): Promise<string> => {
  await Promise.all(names.map(name => buildPlugin(join(PLUGINS, name), join(outputFolder, name))))
  return outputFolder
}

if (import.meta.main) {
  const names = process.argv.length > 2 ? process.argv.slice(2) : pluginNames()
  await buildPlugins(names)
  if (process.argv.length <= 2) await buildWeb()
  console.log(`built ${names.join(', ')}`)
}
