import { copyFileSync, existsSync, rmSync, statSync, utimesSync } from 'node:fs'
import { join } from 'node:path'

import { git, gitLine } from './git-program'

export type IndexCopy = { GIT_INDEX_FILE: string }

export const withIndexCopy = async <Result>(
  folder: string,
  dataFolder: string,
  work: (copy: IndexCopy) => Promise<Result>,
): Promise<Result> => {
  const index = await gitLine(folder, ['rev-parse', '--path-format=absolute', '--git-path', 'index'])
  const path = join(dataFolder, `diff-${crypto.randomUUID()}.index`)
  const copy = { GIT_INDEX_FILE: path }

  try {
    if (existsSync(index)) {
      const { atime, mtime } = statSync(index)
      copyFileSync(index, path)
      utimesSync(path, atime, mtime)
    }
    await git(folder, ['add', '--intent-to-add', '--all'], copy)
    return await work(copy)
  } finally {
    rmSync(path, { force: true })
  }
}
