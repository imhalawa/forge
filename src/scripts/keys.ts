const BRANCH_KEY = /^([A-Z][A-Z0-9]+-\d+)-/u

const LINE_BREAK = /\r?\n/u

const USAGE =
  'usage: keys.ts branch <name> | keys.ts check <key> [<subject>...] (no subjects: one per line on stdin)'

export function parentKey(branch: string): string | undefined {
  const lastSegment = branch.split('/').at(-1) ?? ''
  return BRANCH_KEY.exec(lastSegment)?.[1]
}

export function missingParentKey(subjects: readonly string[], key: string): string[] {
  return subjects.filter((subject) => !subject.startsWith(`${key} `) && !subject.startsWith(`${key}:`))
}

async function readSubjects(subjectArguments: readonly string[]): Promise<string[]> {
  if (subjectArguments.length > 0) {
    return [...subjectArguments]
  }
  return (await Bun.stdin.text()).split(LINE_BREAK).filter((line) => line.trim() !== '')
}

export async function main(argv: readonly string[]): Promise<number> {
  const [command, value, ...subjectArguments] = argv
  if (command === 'branch' && value !== undefined && subjectArguments.length === 0) {
    const key = parentKey(value)
    if (key) {
      console.log(key)
      return 0
    }
    return 1
  }
  if (command === 'check' && value !== undefined) {
    const missing = missingParentKey(await readSubjects(subjectArguments), value)
    for (const subject of missing) {
      console.log(subject)
    }
    return missing.length > 0 ? 1 : 0
  }
  console.error(USAGE)
  return 2
}

if (import.meta.main) {
  process.exit(await main(process.argv.slice(2)))
}
