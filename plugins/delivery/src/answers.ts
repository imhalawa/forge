import type { Core } from '../../../packages/sdk/src'
import { keyOfTicketAddress, parseRunAddress } from './addresses'
import { readFacts } from './facts'
import { nextSteps } from './next'
import { nodeOf } from './node'
import { openQuestions } from './questions'
import { rowsOf, runOfTicket } from './rows'
import type { Run, RunRecord, Settings } from './types'

const findRun = async (core: Core, address: string): Promise<Run | undefined> => {
  const { key } = parseRunAddress(address)
  const document = await core.get<RunRecord>('runs', key)
  return document ? { key, record: document.value } : undefined
}

export const answerNode = async (core: Core, address: string) => {
  const run = await findRun(core, address)
  if (!run) return undefined

  const { part } = parseRunAddress(address)
  return nodeOf(run, part)
}

export const answerRows = async (core: Core, settings: Settings, address: string) => {
  const ticket = keyOfTicketAddress(settings, address)
  if (!ticket) return undefined

  const documents = await core.list<RunRecord>('runs')
  const runs = documents.map(document => ({ key: document.key, record: document.value }))
  const run = runOfTicket(runs, ticket)
  return run ? { rows: rowsOf(run, ticket, settings) } : undefined
}

export const answerRun = async (core: Core, address: string) => {
  const run = await findRun(core, address)
  if (!run) return undefined
  return { key: run.key, record: run.record, questions: openQuestions(run) }
}

export const answerNext = async (core: Core, settings: Settings, address: string) => {
  const run = await findRun(core, address)
  if (!run) return undefined

  const facts = await readFacts(core, run.record, settings)
  return { steps: nextSteps(run, facts, settings) }
}
