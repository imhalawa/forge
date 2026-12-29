export type FileGroup<File> = { folder: string; files: File[] }

export const folderPartOf = (path: string): string => path.slice(0, Math.max(0, path.lastIndexOf('/')))

export const namePartOf = (path: string): string => path.slice(path.lastIndexOf('/') + 1)

const byFolderThenName = (one: string, other: string): number =>
  folderPartOf(one).localeCompare(folderPartOf(other)) || namePartOf(one).localeCompare(namePartOf(other))

export const sortedByFolder = <File extends { path: string }>(files: File[]): File[] =>
  files.toSorted((one, other) => byFolderThenName(one.path, other.path))

export const groupsOf = <File extends { path: string }>(files: File[]): FileGroup<File>[] => {
  const groups: FileGroup<File>[] = []
  for (const file of files) {
    const folder = folderPartOf(file.path)
    const last = groups.at(-1)
    if (last?.folder === folder) last.files.push(file)
    else groups.push({ folder, files: [file] })
  }
  return groups
}
