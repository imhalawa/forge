import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

export type CoreSettings = {
  secretSources: string[]
  providers: Record<string, string>
}

const NOTHING_SET: CoreSettings = { secretSources: [], providers: {} }

export const readCoreSettings = (folder: string): CoreSettings => {
  const path = join(folder, 'config', 'core.json')
  if (!existsSync(path)) return NOTHING_SET

  const saved: Partial<CoreSettings> = JSON.parse(readFileSync(path, 'utf8'))
  return { ...NOTHING_SET, ...saved }
}
