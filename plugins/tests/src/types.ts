export type Outcome = 'passed' | 'failed' | 'skipped'

export type TestCase = {
  name: string
  outcome: Outcome
  message?: string
}

export type OutcomeWords = Record<string, Record<string, Outcome>>

export type Settings = {
  outcomes: OutcomeWords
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
