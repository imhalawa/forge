import { type Core, Problem } from '@imhalawa/forge-sdk'

import { parseRunAddress, runAddress } from '../domain/addresses'
import { openQuestions } from '../domain/question'
import type { Run, RunRecord } from '../domain/run'
import type { Settings } from '../settings'

export const findRun = async (core: Core, address: string): Promise<Run | undefined> => {
  const { key } = parseRunAddress(address)
  const document = await core.get<RunRecord>('runs', key)
  return document ? { key, record: document.value } : undefined
}

export const copyRuns = async (core: Core, runs: { key: string; record: RunRecord }[]): Promise<void> => {
  const documents = await core.list<RunRecord>('runs')
  const stored = new Map(documents.map(document => [document.key, document]))

  for (const { key, record } of runs) {
    const before = stored.get(key)
    if (JSON.stringify(before?.value) === JSON.stringify(record)) continue
    await saveRun(core, key, record, before?.value, before?.version ?? 0)
  }
}

export const refuseOldStore = (settings: Settings): void => {
  if (settings.source === 'own') return

  const reason = 'Delivery is reading the runs of the old Forge, so it cannot change them.'
  throw new Problem('refused', reason, { fix: 'Set "source" to "own" in the Delivery settings.' })
}

export const saveRun = async (
  core: Core,
  key: string,
  record: RunRecord,
  before: RunRecord | undefined,
  version: number,
): Promise<void> => {
  const address = runAddress(key)
  const asked = before ? openQuestions({ key, record: before }) : []
  const askedIds = new Set(asked.map(question => question.id))

  const newQuestions = openQuestions({ key, record }).filter(question => !askedIds.has(question.id))
  const askedEvents = newQuestions.map(question => ({ name: 'question-asked', address, data: question }))
  const changedEvent = { name: 'run-updated', address, data: {} }

  await core.commit({
    writes: [{ collection: 'runs', key, value: record, expects: version }],
    events: [changedEvent, ...askedEvents],
  })
}
