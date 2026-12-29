export type Outcome = 'passed' | 'failed' | 'skipped'

export type TestCase = {
  name: string
  outcome: Outcome
  message?: string
  at?: number
}

export type Stamp = {
  commit?: string
  staged?: number
  unstaged?: number
  changedAt?: number
}

export type Results = Stamp & {
  at: number
  runner?: string
  cases: TestCase[]
}

const changesIn = ({ staged = 0, unstaged = 0 }: Stamp): number => staged + unstaged

export const isOutdated = (recorded: Stamp & { at?: number }, now: Stamp): boolean | undefined => {
  if (!recorded.commit || !now.commit) return undefined
  const isEditedSince = (now.changedAt ?? 0) > (recorded.at ?? Infinity)
  return recorded.commit !== now.commit || changesIn(recorded) !== changesIn(now) || isEditedSince
}

export const merged = (before: TestCase[], after: TestCase[]): TestCase[] => {
  const byName = new Map([...before, ...after].map(testCase => [testCase.name, testCase]))
  return [...byName.values()]
}

export const totalsOf = (cases: TestCase[]) => {
  const count = (outcome: Outcome) => cases.filter(testCase => testCase.outcome === outcome).length
  return { passed: count('passed'), failed: count('failed'), skipped: count('skipped') }
}
