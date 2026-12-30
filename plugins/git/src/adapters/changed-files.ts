import type { ChangedFile } from '../domain/changed-file'
import { stagedFlag, stateOf, type StatusEntry } from '../domain/file-status'
import { git, nulList } from './git-program'
import { readStatus } from './git-status'
import { type IndexCopy, withIndexCopy } from './index-copy'

type Question = {
  folder: string
  dataFolder: string
  base?: string
  path?: string
  isWhole?: boolean
}

type Counts = {
  additions: number
  deletions: number
  isBinary: boolean
}

const HUNK_START = '\n@@ '
const FILE_START = /(?<=\n)(?=diff --git )/u
const BINARY_COUNT = '-'
const NO_COUNTS: Counts = { additions: 0, deletions: 0, isBinary: false }

const WHOLE_FILE = '-U1000000'

export const diffOptions = (base: string, isWhole: boolean): string[] => [
  '--literal-pathspecs',
  'diff',
  base,
  '--no-renames',
  '--no-ext-diff',
  '--no-textconv',
  '--no-color',
  ...(isWhole ? [WHOLE_FILE] : []),
]

const readCounts = (output: string): Map<string, Counts> => {
  const entries = nulList(output).map((entry): [string, Counts] => {
    const [additions = '', deletions = '', ...path] = entry.split('\t')
    const counts = {
      additions: Number(additions) || 0,
      deletions: Number(deletions) || 0,
      isBinary: additions === BINARY_COUNT,
    }
    return [path.join('\t'), counts]
  })
  return new Map(entries)
}

const readLetters = (output: string): Map<string, string> => {
  const fields = nulList(output)
  const letters = new Map<string, string>()
  for (let at = 0; at + 1 < fields.length; at += 2) {
    letters.set(fields[at + 1]!, fields[at]!)
  }
  return letters
}

const readPatches = async (folder: string, options: string[], paths: string[], copy: IndexCopy) => {
  const all = await git(folder, [...options, '--', ...paths], copy)
  const names = await git(folder, [...options, '--name-only', '-z', '--', ...paths], copy)
  const changed = nulList(names)
  const sections = all ? all.split(FILE_START) : []

  if (sections.length === changed.length) {
    return new Map(changed.map((path, index) => [path, sections[index]!]))
  }

  const single = await Promise.all(
    changed.map(async (path): Promise<[string, string]> => [path, await git(folder, [...options, '--', path], copy)]),
  )
  return new Map(single)
}

const toFile = (
  path: string,
  entry: StatusEntry | undefined,
  letter: string | undefined,
  counts: Counts,
  text: string,
): ChangedFile => {
  const codes = entry ? `${entry.inIndex}${entry.inFolder}` : ''

  return {
    path,
    state: stateOf(letter ?? codes),
    ...counts,
    isStaged: stagedFlag(entry),
    version: Bun.hash(text).toString(36),
    patch: text.includes(HUNK_START) ? text : undefined,
  }
}

export const readChanges = ({ folder, dataFolder, base, path, isWhole = false }: Question): Promise<ChangedFile[]> =>
  withIndexCopy(folder, dataFolder, async copy => {
    const paths = path ? [path] : []
    const options = diffOptions(base ?? 'HEAD', isWhole)

    const status = await readStatus(folder, paths)
    const numbers = await git(folder, [...options, '--numstat', '-z', '--', ...paths], copy)
    const namesAndLetters = await git(folder, [...options, '--name-status', '-z', '--', ...paths], copy)
    const patches = await readPatches(folder, options, paths, copy)

    const counts = readCounts(numbers)
    const letters = readLetters(namesAndLetters)
    const entries = new Map(status.map(entry => [entry.path, entry]))
    const everyPath = [...new Set([...letters.keys(), ...entries.keys()])].sort()

    return everyPath.map(found =>
      toFile(found, entries.get(found), letters.get(found), counts.get(found) ?? NO_COUNTS, patches.get(found) ?? ''),
    )
  })
