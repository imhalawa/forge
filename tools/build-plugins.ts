import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

import { contracts } from '../packages/contracts/src'
import type { Manifest } from '../packages/core/src/plugins/manifest'

type BuildExtra = { build: (outputFolder: string) => Promise<void> }

const FORGE = resolve(import.meta.dir, '..')
const PLUGINS = join(FORGE, 'plugins')
const OUTPUT = join(FORGE, 'dist', 'plugins')
const COPIED = ['settings.schema.json', 'assets', 'skills']

const usedContracts = (manifest: Manifest) => {
  const { offers, asks = [], sends = [], agentTools = [], answersForOthers = {}, listensTo = [] } = manifest
  const used = new Set([...offers, ...asks, ...sends, ...listensTo, ...agentTools, ...Object.keys(answersForOthers)])
  const known = contracts.filter(contract => used.delete(contract.id))
  if (used.size > 0) throw new Error(`${manifest.id} names unknown contracts: ${[...used].join(', ')}`)
  return known
}

const bundle = async (source: string, output: string): Promise<void> => {
  const result = await Bun.build({
    entrypoints: [join(source, 'src', 'main.ts')],
    outdir: output,
    target: 'bun',
  })
  if (!result.success) throw new AggregateError(result.logs, `${source} could not be bundled.`)
}

const buildExtra = async (source: string, output: string): Promise<void> => {
  const path = join(source, 'build.ts')
  if (!existsSync(path)) return
  const extra = (await import(path)) as BuildExtra
  await extra.build(output)
}

export const buildPlugin = async (name: string, outputFolder = OUTPUT): Promise<string> => {
  const source = join(PLUGINS, name)
  const output = join(outputFolder, name)
  const text = readFileSync(join(source, 'manifest.json'), 'utf8')
  const manifest = JSON.parse(text) as Manifest

  rmSync(output, { recursive: true, force: true })
  mkdirSync(output, { recursive: true })
  if (manifest.run) await bundle(source, output)
  writeFileSync(join(output, 'manifest.json'), text)
  writeFileSync(join(output, 'contracts.json'), JSON.stringify(usedContracts(manifest), undefined, 2))

  for (const name of COPIED) {
    const path = join(source, name)
    if (existsSync(path)) cpSync(path, join(output, name), { recursive: true })
  }
  await buildExtra(source, output)
  return output
}

export const pluginNames = (): string[] =>
  readdirSync(PLUGINS).filter(name => existsSync(join(PLUGINS, name, 'manifest.json')))

export const buildAllPlugins = async (outputFolder = OUTPUT): Promise<string> => {
  await Promise.all(pluginNames().map(name => buildPlugin(name, outputFolder)))
  return outputFolder
}

if (import.meta.main) {
  const names = process.argv.length > 2 ? process.argv.slice(2) : pluginNames()
  await Promise.all(names.map(name => buildPlugin(name)))
  console.log(`built ${names.join(', ')}`)
}
