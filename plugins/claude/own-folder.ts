import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'

const PLUGIN = {
  name: 'my-forge',
  version: '1.0.0',
  description: 'Your own skills and hooks. Forge creates this folder once and never overwrites it.',
}
const MARKETPLACE = {
  name: 'my-forge',
  owner: { name: 'You' },
  plugins: [{ name: PLUGIN.name, source: './', description: PLUGIN.description }],
}
const FIRST_FILES = {
  '.claude-plugin/marketplace.json': MARKETPLACE,
  '.claude-plugin/plugin.json': PLUGIN,
  'hooks/hooks.json': { hooks: {} },
}

export const makeOwnFolder = (forgeFolder: string): string => {
  const folder = join(forgeFolder, 'claude')
  if (existsSync(folder)) return folder

  mkdirSync(join(folder, 'skills'), { recursive: true })
  for (const [name, content] of Object.entries(FIRST_FILES)) {
    const path = join(folder, name)
    mkdirSync(dirname(path), { recursive: true })
    writeFileSync(path, `${JSON.stringify(content, undefined, 2)}\n`)
  }
  return folder
}
