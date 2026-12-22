import type { WebFile } from '../../../types'

export type FileLayout = 'list' | 'tree'
export type Folder = { path: string; name: string; folders: Folder[]; files: WebFile[] }

export const splitPath = (path: string) => {
  const end = path.lastIndexOf('/') + 1
  return { folder: path.slice(0, end), name: path.slice(end) }
}

const byName = (one: WebFile, other: WebFile) => splitPath(one.path).name.localeCompare(splitPath(other.path).name) || one.path.localeCompare(other.path)

const joined = (folder: Folder): Folder => {
  const [only] = folder.folders
  return only && folder.folders.length === 1 && folder.files.length === 0 ? { ...only, name: `${folder.name}/${only.name}` } : folder
}

export const treeOf = (files: WebFile[], path = '', name = ''): Folder => {
  const inside = files.filter(file => file.path.slice(path.length).includes('/'))
  const names = [...new Set(inside.map(file => file.path.slice(path.length).split('/')[0]!))].sort((one, other) => one.localeCompare(other))
  return {
    path, name,
    folders: names.map(child => joined(treeOf(inside.filter(file => file.path.startsWith(`${path}${child}/`)), `${path}${child}/`, child))),
    files: files.filter(file => !inside.includes(file)).sort(byName),
  }
}

const filesIn = (folder: Folder): WebFile[] => [...folder.folders.flatMap(filesIn), ...folder.files]

export const inOrder = (files: WebFile[], layout: FileLayout): WebFile[] => (layout === 'tree' ? filesIn(treeOf(files)) : [...files].sort(byName))

export const tellingFolder = (file: WebFile, files: WebFile[]): string => {
  const { folder, name } = splitPath(file.path)
  const others = files.filter(other => other !== file && splitPath(other.path).name === name).map(other => splitPath(other.path).folder)
  if (others.length === 0) return ''
  const parts = folder.split('/').filter(Boolean)
  const tails = parts.map((_part, index) => parts.slice(-index - 1).join('/'))
  return tails.find(tail => !others.some(other => `/${other}`.endsWith(`/${tail}/`))) ?? (folder || 'Top folder')
}
