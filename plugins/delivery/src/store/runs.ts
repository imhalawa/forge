import type { Core } from '@imhalawa/forge-sdk'

import { parseRunAddress, runAddress } from '../domain/addresses'
import { openQuestions } from '../domain/question'
import type { Run, RunRecord } from '../domain/run'

export const findRun = async (core: Core, address: string): Promise<Run | undefined> => {
  const { key } = parseRunAddress(address)
  const document = await core.get<RunRecord>('runs', key)
  return document ? { key, record: document.value } : undefined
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
