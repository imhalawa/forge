import { existsSync, readFileSync, realpathSync } from 'node:fs'
import { join, sep } from 'node:path'

import type { PluginPackage } from './manifest'
import { stylesheetProblems } from './stylesheet-checks'

const isInside = (folder: string, path: string): boolean =>
  existsSync(path) && realpathSync(path).startsWith(`${realpathSync(folder)}${sep}`)

export const pageFileProblems = ({ folder, manifest }: PluginPackage): string[] => {
  const views = manifest.contributes?.views ?? []
  const files = [...new Set(views.flatMap(({ module, style }) => [module, style].filter(file => file !== undefined)))]
  return files.flatMap(file => {
    const path = join(folder, file)
    if (!isInside(folder, path)) return [`names ${file}, which is not in the plugin`]
    if (!file.endsWith('.css')) return []
    return stylesheetProblems(readFileSync(path, 'utf8'), manifest.id).map(problem => `${file} has ${problem}`)
  })
}
