import { type Core, toProblem } from '@imhalawa/forge-sdk'

import { parseRunAddress, runAddress } from '../domain/addresses'
import { openQuestions } from '../domain/question'
import type { Run, RunRecord } from '../domain/run'

const TRIES = 5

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
  const told = { show: ['activity', 'toast', 'news'], kind: 'question' }
  const askedEvents = newQuestions.map(question =>
    ({ name: 'question-asked', address, data: { ...question, ...told } }))
  const changedEvent = { name: 'run-updated', address, data: {} }

  await core.commit({
    writes: [{ collection: 'runs', key, value: record, expects: version }],
    events: [changedEvent, ...askedEvents],
  })
}

export const saveAgainWhenChanged = async <Result>(save: () => Promise<Result>, tries = TRIES): Promise<Result> => {
  try {
    return await save()
  } catch (error) {
    if (toProblem(error).code !== 'changed' || tries <= 1) throw error
    return saveAgainWhenChanged(save, tries - 1)
  }
}

export const updateRun = (core: Core, key: string, change: (current: RunRecord) => RunRecord): Promise<void> =>
  saveAgainWhenChanged(async () => {
    const document = await core.get<RunRecord>('runs', key)
    if (!document) return

    const record = change(document.value)
    if (Bun.deepEquals(record, document.value)) return
    await saveRun(core, key, record, document.value, document.version)
  })
