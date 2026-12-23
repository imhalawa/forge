export type Outcome = 'passed' | 'failed' | 'skipped'

export type TestCase = {
  name: string
  outcome: Outcome
  message?: string
}

export type Stamp = {
  commit?: string
  staged?: number
  unstaged?: number
}

export type Results = Stamp & {
  at: number
  runner?: string
  cases: TestCase[]
}

export const isOutdated = (recorded: Stamp, now: Stamp): boolean | undefined => {
  if (!recorded.commit || !now.commit) return undefined
  return (
    recorded.commit !== now.commit || recorded.staged !== now.staged || recorded.unstaged !== now.unstaged
  )
}

export const merged = (before: TestCase[], after: TestCase[]): TestCase[] => {
  const byName = new Map([...before, ...after].map(testCase => [testCase.name, testCase]))
  return [...byName.values()]
}

export const totalsOf = (cases: TestCase[]) => {
  const count = (outcome: Outcome) => cases.filter(testCase => testCase.outcome === outcome).length
  return { passed: count('passed'), failed: count('failed'), skipped: count('skipped') }
}
