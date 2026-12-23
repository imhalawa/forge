import { join } from 'node:path'

import { readSettingsFile } from './settings-file'

export type CoreSettings = {
  secretSources: string[]
  providers: Record<string, string>
}

const NOTHING_SET: CoreSettings = { secretSources: [], providers: {} }

export const readCoreSettings = (folder: string): CoreSettings => {
  const saved = readSettingsFile(join(folder, 'config', 'core.json'))
  return { ...NOTHING_SET, ...saved }
}
