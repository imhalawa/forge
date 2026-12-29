import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

import type { Contributes } from '@imhalawa/forge-sdk/contributes'
import { buildPage, pageFilesOf } from './build-page'
import { describePlugin } from './describe-plugin'
import { entryCode } from './entry-code'
import type { PluginFile } from './plugin-files'

type BuildExtra = { build: (outputFolder: string) => Promise<void> }

const COPIED = ['settings.schema.json', 'assets']

const bundle = async (source: string, output: string, files: PluginFile[]): Promise<void> => {
  const entry = join(source, 'main.ts')
  const result = await Bun.build({
    entrypoints: [entry],
    files: { [entry]: entryCode(files) },
    outdir: output,
    naming: 'main.js',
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

const writeJson = (path: string, value: unknown): void => writeFileSync(path, JSON.stringify(value, undefined, 2))

export const buildPlugin = async (sourceFolder: string, output: string): Promise<void> => {
  const source = resolve(sourceFolder)
  const { manifest, definitions, files } = await describePlugin(source)

  rmSync(output, { recursive: true, force: true })
  mkdirSync(output, { recursive: true })
  if (!manifest.runsIn && files.length > 0) await bundle(source, output, files)
  const { modules, styles } = pageFilesOf(manifest.contributes as Contributes | undefined)
  await buildPage(source, output, modules, styles)
  writeJson(join(output, 'manifest.json'), manifest)
  writeJson(join(output, 'catalog.json'), definitions)

  for (const name of COPIED) {
    const path = join(source, name)
    if (existsSync(path)) cpSync(path, join(output, name), { recursive: true })
  }
  await buildExtra(source, output)
}
