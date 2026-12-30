import { existsSync, readdirSync, rmSync } from 'node:fs'
import { join } from 'node:path'

import { logProblem } from '@imhalawa/forge-sdk/log'
import { Problem } from '@imhalawa/forge-sdk/problem'
import type { ListedTheme } from '@imhalawa/forge-sdk/theme-checks'
import { unpackZip } from '../unpack-zip'
import { INVALID_THEME, readTheme, type ThemeFile } from './read-theme'

type Options = { added: string; shipped?: string; changed: (theme: string) => void }
type Found = ThemeFile & { folder: string; isBuiltIn: boolean }

const DEFAULT_ID = 'forge'

const themesIn = (root: string | undefined, isBuiltIn: boolean): Found[] => {
  if (!root || !existsSync(root)) return []
  return readdirSync(root).flatMap(name => {
    const folder = join(root, name)
    try {
      return [{ ...readTheme(folder), folder, isBuiltIn }]
    } catch (error) {
      logProblem(error)
      return []
    }
  })
}

export class ThemeHost {
  constructor(private readonly options: Options) {}

  all(): ListedTheme[] {
    return this.found()
      .map(({ folder, ...theme }) => theme)
      .sort((one, other) => one.name.localeCompare(other.name))
  }

  async install(zipPath: string): Promise<void> {
    const read = (folder: string) => {
      const theme = readTheme(folder)
      this.checkFree(theme.id)
      return { ...theme, folder }
    }
    const into = this.options.added
    const { id, folder } = await unpackZip(zipPath, { into, prefix: 'theme-', code: INVALID_THEME, read })

    for (const older of themesIn(into, false)) {
      if (older.id === id && older.folder !== folder) rmSync(older.folder, { recursive: true, force: true })
    }
    this.options.changed(id)
  }

  remove(id: string): void {
    const theme = this.found().find(one => one.id === id)
    if (!theme) throw new Problem('invalid-input', `There is no theme "${id}".`)
    if (theme.isBuiltIn) throw new Problem('refused', `${theme.name} comes with Forge and cannot be removed.`)

    rmSync(theme.folder, { recursive: true, force: true })
    this.options.changed(id)
  }

  private found(): Found[] {
    return [...themesIn(this.options.shipped, true), ...themesIn(this.options.added, false)]
  }

  private checkFree(id: string): void {
    const isShipped = themesIn(this.options.shipped, true).some(theme => theme.id === id)
    if (id === DEFAULT_ID || isShipped) throw new Problem(INVALID_THEME, `The theme id "${id}" is already taken.`)
  }
}
