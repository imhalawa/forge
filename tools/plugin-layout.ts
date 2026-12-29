import { basename, dirname, join } from 'node:path'

const NOTHING_NAMED = /^(?:types|utils?|helpers?|common|misc|shared|index)\.tsx?$/u
const PLUGIN_SOURCE = /^(?:plugins\/[^/]+\/(?:session\/|page\/)?|packages\/web\/(?:page\/)?)src\//u
const IMPORTED = /from '(\.[^']*)'/gu

const MAY_IMPORT: Record<string, readonly string[]> = {
  'domain': [],
  'adapters': ['domain'],
  'store': ['domain', 'adapters'],
  'events': ['domain'],
  'queries': ['domain', 'adapters', 'store'],
  'commands': ['domain', 'adapters', 'store', 'queries'],
  'listeners': ['domain', 'adapters', 'store'],
  'jobs': ['domain', 'adapters', 'store'],
  'mcp': ['domain', 'adapters', 'store'],
  'pane': ['domain', 'adapters'],
  'core-client': ['domain'],
  'hooks': ['domain', 'core-client'],
  'ui': ['domain', 'hooks', 'core-client', 'atoms', 'molecules'],
  'atoms': ['domain', 'hooks'],
  'molecules': ['domain', 'hooks', 'core-client', 'atoms'],
  'organisms': ['domain', 'hooks', 'core-client', 'atoms', 'molecules', 'ui'],
  'pages': ['domain', 'hooks', 'core-client', 'atoms', 'molecules', 'organisms'],
}
const SETTINGS = 'settings'

const sourceOf = (path: string): string | undefined => PLUGIN_SOURCE.exec(path)?.[0]

const importProblem = (path: string, source: string, imported: string): string | undefined => {
  const target = join(dirname(path), imported)
  if (!target.startsWith(source)) return undefined

  const [folder = ''] = path.slice(source.length).split('/')
  const [other = ''] = target.slice(source.length).split('/')
  const allowed = MAY_IMPORT[folder] ?? []
  if (other === folder || other === SETTINGS || allowed.includes(other)) return undefined
  return `${path}: ${folder} may not import ${other}`
}

export const layoutProblems = (path: string, text: string): string[] => {
  const source = sourceOf(path)
  if (!source) return []
  const vague = 'types, utils, helpers, common, misc, shared or index'
  if (NOTHING_NAMED.test(basename(path))) return [`${path}: use a file name that says what is in it (not ${vague})`]

  const inside = path.slice(source.length)
  if (!inside.includes('/')) return []

  const [folder = ''] = inside.split('/')
  if (!MAY_IMPORT[folder]) return [`${path}: ${folder} is not an allowed source folder`]

  const imports = [...text.matchAll(IMPORTED)].map(match => match[1]!)
  return imports.flatMap(imported => importProblem(path, source, imported) ?? [])
}
