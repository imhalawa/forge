import { existsSync, mkdirSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

import { Problem, toProblem } from '@imhalawa/forge-sdk/problem'
import type { ListedTheme } from '@imhalawa/forge-sdk/theme-checks'
import { INVALID_THEME, parseTheme, readTheme, THEME_FILE } from './read-theme'
import { themeTextIn } from './theme-zip'

type Options = { added: string; shipped?: string; changed: (theme: string) => void }
type Found = ListedTheme & { folder: string }

const DEFAULT_ID = 'forge'

const themeIn = (root: string, name: string, isBuiltIn: boolean): Found => {
  const folder = join(root, name)
  try {
    return { ...readTheme(folder), folder, isBuiltIn }
  } catch (error) {
    const problem = toProblem(error).message
    return { id: name, name, version: '', author: { name: '' }, folder, isBuiltIn, problem }
  }
}

const themesIn = (root: string | undefined, isBuiltIn: boolean): Found[] => {
  if (!root || !existsSync(root)) return []
  const folders = readdirSync(root, { withFileTypes: true }).filter(entry => entry.isDirectory())
  return folders.map(({ name }) => themeIn(root, name, isBuiltIn))
}

export class ThemeHost {
  constructor(private readonly options: Options) {}

  all(): ListedTheme[] {
    return this.found()
      .map(({ folder, ...theme }) => theme)
      .sort((one, other) => one.name.localeCompare(other.name))
  }

  async install(zipPath: string): Promise<void> {
    const theme = parseTheme(await themeTextIn(zipPath))
    if (this.takenByForge().has(theme.id)) {
      throw new Problem(INVALID_THEME, `The theme id "${theme.id}" is already taken.`)
    }
    const folder = join(this.options.added, theme.id)
    const path = join(folder, THEME_FILE)
    const draft = `${path}.${crypto.randomUUID()}`
    mkdirSync(folder, { recursive: true })
    writeFileSync(draft, JSON.stringify(theme))
    renameSync(draft, path)
    this.options.changed(theme.id)
  }

  remove(id: string): void {
    const theme = this.found().find(one => one.id === id)
    if (!theme) throw new Problem('invalid-input', `There is no theme "${id}".`)
    if (theme.isBuiltIn) throw new Problem('refused', `${theme.name} comes with Forge and cannot be removed.`)

    rmSync(theme.folder, { recursive: true, force: true })
    this.options.changed(id)
  }

  private found(): Found[] {
    const taken = this.takenByForge()
    const added = themesIn(this.options.added, false).filter(theme => !taken.has(theme.id))
    return [...themesIn(this.options.shipped, true), ...added]
  }

  private takenByForge(): Set<string> {
    return new Set([DEFAULT_ID, ...themesIn(this.options.shipped, true).map(theme => theme.id)])
  }
}
