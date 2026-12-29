import type { Core } from '@imhalawa/forge-sdk'

type Case = { name: string; outcome: string; message?: string; at?: number }

type Kept = { at: number; cases: Case[]; isOutdated?: boolean }

const readKept = async (core: Core, folder: string): Promise<Kept | undefined> => {
  try {
    return await core.request<Kept | undefined>('read-test-results', { address: `tests:${folder}` })
  } catch {
    return undefined
  }
}

export const lastTestRun = async (core: Core, folder: string) => {
  const kept = await readKept(core, folder)
  if (!kept?.cases) return undefined

  const { at, cases, isOutdated } = kept
  const latest = cases.filter(testCase => testCase.at === at)
  const ran = latest.length > 0 ? latest : cases
  const of = (outcome: string) => ran.filter(testCase => testCase.outcome === outcome)
  const failures = of('failed').map(({ name, message }) => (message ? { name, message } : { name }))
  return { at, isOutdated: isOutdated === true, passed: of('passed').length, skipped: of('skipped').length, failures }
}
