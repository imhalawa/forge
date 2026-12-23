import type { Core } from '../../../packages/sdk/src'
import type { Outcome, Results, Stamp, TestCase } from './types'

const COLLECTION = 'results'

export const readResults = async (core: Core, folder: string): Promise<Results | undefined> => {
  const document = await core.get<Results>(COLLECTION, folder)
  return document?.value
}

export const stampOf = async (core: Core, folder: string): Promise<Stamp> => {
  try {
    const workspace = await core.request<Stamp | undefined>('read-working-folder', { address: `git:${folder}` })
    const { commit, staged, unstaged } = workspace ?? {}
    return { commit, staged, unstaged }
  } catch {
    return {}
  }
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

export const keepResults = async (core: Core, folder: string, cases: TestCase[], runner?: string) => {
  const kept = await core.get<Results>(COLLECTION, folder)
  const results: Results = {
    ...(await stampOf(core, folder)),
    at: Date.now(),
    runner,
    cases: merged(kept?.value.cases ?? [], cases),
  }
  await core.put(COLLECTION, folder, results, kept?.version ?? 0)

  const totals = totalsOf(cases)
  await core.publish({ name: 'tests-finished', address: `tests:${folder}`, data: totals })
  return totals
}
