import { copyFileSync, mkdirSync } from 'node:fs'
import { basename, join } from 'node:path'

import type { Contributes } from '@imhalawa/forge-sdk/contributes'
import { sharedModules } from './shared-modules'

export const pageFilesOf = (contributes: Contributes = {}) => {
  const views = contributes.views ?? []
  const named = (files: (string | undefined)[]) => [...new Set(files.filter(file => file !== undefined))]
  return { modules: named(views.map(view => view.module)), styles: named(views.map(view => view.style)) }
}

const bundle = async (source: string, output: string, modules: string[]): Promise<void> => {
  const entries = modules.map(module => join(source, 'page', 'src', `${basename(module, '.js')}.tsx`))
  const result = await Bun.build({
    entrypoints: entries,
    root: join(source, 'page', 'src'),
    outdir: join(output, 'page'),
    target: 'browser',
    minify: true,
    splitting: true,
    naming: { entry: '[name].[ext]', chunk: 'chunk-[hash].[ext]', asset: '[name].[ext]' },
    external: ['*.ttf'],
    define: { 'process.env.NODE_ENV': '"production"' },
    plugins: [sharedModules],
  })
  if (!result.success) throw new AggregateError(result.logs, `The page of ${source} did not build.`)
}

export const buildPage = async (source: string, output: string, modules: string[], styles: string[]): Promise<void> => {
  if (modules.length === 0 && styles.length === 0) return
  mkdirSync(join(output, 'page'), { recursive: true })
  if (modules.length > 0) await bundle(source, output, modules)
  for (const style of styles) copyFileSync(join(source, 'page', 'src', basename(style)), join(output, style))
}
