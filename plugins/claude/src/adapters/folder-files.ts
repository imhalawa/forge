const MOST_FILES = 3000
const MOST_LOOKED_AT = 40_000
const SKIPPED = ['node_modules/', 'dist/', 'bin/', 'obj/']

const isSkipped = (path: string): boolean => SKIPPED.some(part => path.startsWith(part) || path.includes(`/${part}`))

export const filesIn = async (folder: string): Promise<string[]> => {
  const files: string[] = []
  let lookedAt = 0
  try {
    for await (const path of new Bun.Glob('**/*').scan({ cwd: folder })) {
      lookedAt += 1
      if (!isSkipped(path)) files.push(path)
      if (files.length === MOST_FILES || lookedAt === MOST_LOOKED_AT) break
    }
  } catch {
    return files
  }
  return files.toSorted()
}
