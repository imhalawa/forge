import type { Core } from '../../../packages/sdk/src'
import { runAddress } from './addresses'
import { openQuestions } from './questions'
import type { RunRecord } from './types'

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
  const askedEvents = newQuestions.map(question => ({ name: 'delivery.asked@1', address, data: question }))
  const changedEvent = { name: 'delivery.changed@1', address, data: {} }

  await core.commit({
    writes: [{ collection: 'runs', key, value: record, expects: version }],
    events: [changedEvent, ...askedEvents],
  })
}
