import { existsSync, readFileSync } from 'node:fs'

import { Problem } from '@imhalawa/forge-sdk/problem'

export const readSettingsFile = (path: string): Record<string, unknown> => {
  if (!existsSync(path)) return {}
  const text = readFileSync(path, 'utf8')
  try {
    return JSON.parse(text) as Record<string, unknown>
  } catch {
    throw new Problem('invalid-input', `${path} is not valid JSON.`, { fix: 'Correct the file, then start again.' })
  }
}
