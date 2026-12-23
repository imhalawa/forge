import { existsSync, readFileSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'

const FOLDERS = ['queries', 'commands', 'events', 'listeners', 'jobs'] as const
const ALL_CODE = new Bun.Glob('**/src/**/*.{ts,tsx}')

export type Folder = (typeof FOLDERS)[number]

export type PluginFile = {
  folder: Folder
  name: string
  path: string
  exported: Record<string, unknown>
}

const readFile = async (source: string, path: string): Promise<PluginFile> => ({
  folder: basename(dirname(path)) as Folder,
  name: basename(path, '.ts'),
  path,
  exported: await import(join(source, path)),
})

export const readPluginFiles = async (source: string): Promise<PluginFile[]> => {
  if (!existsSync(join(source, 'src'))) return []
  const glob = new Bun.Glob(`src/{${FOLDERS.join(',')}}/*.ts`)
  const paths = [...glob.scanSync(source)].sort()
  return Promise.all(paths.map(path => readFile(source, path)))
}

export const readAllCode = (source: string): string[] => {
  const paths = [...ALL_CODE.scanSync(source)].filter(path => !path.includes('node_modules'))
  return paths.map(path => readFileSync(join(source, path), 'utf8'))
}
