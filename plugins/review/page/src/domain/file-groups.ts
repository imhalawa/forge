export type Tree<File> = { files: File[]; folders: Folder<File>[] }
export type Folder<File> = Tree<File> & { name: string; path: string }

export const folderPartOf = (path: string): string => path.slice(0, Math.max(0, path.lastIndexOf('/')))

export const namePartOf = (path: string): string => path.slice(path.lastIndexOf('/') + 1)

const byFolderThenName = (one: string, other: string): number =>
  folderPartOf(one).localeCompare(folderPartOf(other)) || namePartOf(one).localeCompare(namePartOf(other))

export const sortedByFolder = <File extends { path: string }>(files: File[]): File[] =>
  files.toSorted((one, other) => byFolderThenName(one.path, other.path))

export const sortedByName = <File extends { path: string }>(files: File[]): File[] =>
  files.toSorted((one, other) => namePartOf(one.path).localeCompare(namePartOf(other.path)))

const shortFoldersOf = (path: string): string[] =>
  path.split('/').slice(0, -1).toReversed().map(folder => folder.slice(folder.lastIndexOf('.') + 1))

export const hintOf = (path: string, paths: string[]): string | undefined => {
  const twins = paths.filter(other => other !== path && namePartOf(other) === namePartOf(path))
  if (twins.length === 0) return undefined

  const others = twins.map(shortFoldersOf)
  const isOwn = (folder: string, depth: number) => others.every(folders => folders[depth] !== folder)
  return shortFoldersOf(path).find(isOwn) ?? folderPartOf(path)
}

const folderOf = <File extends { path: string }>(files: File[], above: string, name: string): Folder<File> => {
  const path = `${above}${name}`
  const tree = treeOf(files, `${path}/`)
  const [only, ...others] = tree.folders
  if (tree.files.length > 0 || !only || others.length > 0) return { ...tree, name, path }
  return { ...only, name: `${name}/${only.name}` }
}

export const treeOf = <File extends { path: string }>(files: File[], above = ''): Tree<File> => {
  const direct: File[] = []
  const inside = new Map<string, File[]>()
  for (const file of files) {
    const [name = '', ...below] = file.path.slice(above.length).split('/')
    if (below.length === 0) direct.push(file)
    else inside.set(name, [...(inside.get(name) ?? []), file])
  }
  return { files: direct, folders: [...inside].map(([name, own]) => folderOf(own, above, name)) }
}
