import type { Core } from '@imhalawa/forge-sdk'

import { isOutdated, merged, type Results, type Stamp, type TestCase, totalsOf } from '../domain/test-results'

const RESULTS = 'results'

export const testResults = async (core: Core, folder: string) => {
  const results = await readResults(core, folder)
  if (!results) return undefined

  const { at, runner, cases } = results
  const now = await stampOf(core, folder)
  return { at, runner, cases, ...totalsOf(cases), isOutdated: isOutdated(results, now) }
}

export const readResults = async (core: Core, folder: string): Promise<Results | undefined> => {
  const document = await core.get<Results>(RESULTS, folder)
  return document?.value
}

const stampOf = async (core: Core, folder: string): Promise<Stamp> => {
  try {
    const workspace = await core.request<Stamp | undefined>('read-working-folder', { address: `git:${folder}` })
    const { commit, staged, unstaged } = workspace ?? {}
    return { commit, staged, unstaged }
  } catch {
    return {}
  }
}

export const keepResults = async (core: Core, folder: string, cases: TestCase[], runner?: string) => {
  const kept = await core.get<Results>(RESULTS, folder)
  const results: Results = {
    ...(await stampOf(core, folder)),
    at: Date.now(),
    runner,
    cases: merged(kept?.value.cases ?? [], cases),
  }
  await core.put(RESULTS, folder, results, kept?.version ?? 0)

  const totals = totalsOf(cases)
  const { passed, failed } = totals
  const outcome = failed > 0 ? 'failed' : 'passed'
  const where = folder.split('/').slice(-2).join('/')
  const text = `Tests ${outcome} in ${where}: ${passed} passed, ${failed} failed`
  await core.publish({ name: 'tests-finished', address: `tests:${folder}`, data: { ...totals, text } })
  return totals
}
