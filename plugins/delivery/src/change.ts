import { Problem, type Core } from '../../../packages/sdk/src'
import { parseRunAddress } from './addresses'
import { syncLinks } from './links'
import { answerNote, openQuestions } from './questions'
import { applyCommand } from './registry/apply'
import { RegistryError } from './registry/json'
import { emptyRegistry, type Registry } from './registry/lanes'
import { saveRun } from './save'
import type { RunRecord, Settings } from './types'

export type Change = { command: string; argument?: string; payload?: unknown }
export type Answer = { question: string; answer: string }

const refuseOldStore = (settings: Settings): void => {
  if (settings.source === 'own') return

  const reason = 'Delivery is reading the runs of the old Forge, so it cannot change them.'
  throw new Problem('refused', reason, { fix: 'Set "source" to "own" in the Delivery settings.' })
}

const applied = (before: Registry, { command, argument = '', payload }: Change) => {
  try {
    return applyCommand(before, command, argument, payload)
  } catch (error) {
    if (error instanceof RegistryError) throw new Problem('refused', error.message)
    throw error
  }
}

export const changeRun = async (core: Core, settings: Settings, address: string, change: Change) => {
  refuseOldStore(settings)
  const { key } = parseRunAddress(address)
  const document = await core.get<Registry>('runs', key)
  const before = document?.value ?? emptyRegistry()

  const { record, result, isChanged } = applied(before, change)
  if (!isChanged) return { record, result }

  const stored = record as unknown as RunRecord
  await saveRun(core, key, stored, document?.value as unknown as RunRecord, document?.version ?? 0)
  await syncLinks(core, settings)
  return { record, result }
}

export const answerQuestion = async (core: Core, settings: Settings, address: string, { question, answer }: Answer) => {
  refuseOldStore(settings)
  const { key } = parseRunAddress(address)
  const document = await core.get<RunRecord>('runs', key)
  const open = document ? openQuestions({ key, record: document.value }) : []
  const asked = open.find(candidate => candidate.id === question)
  if (!document || !asked) throw new Problem('refused', 'This question is not open any more.')

  const record = structuredClone(document.value)
  const lane = record.lanes.find(candidate => candidate.pr === asked.part && candidate.state !== 'dropped')
  if (!lane) throw new Problem('refused', 'The change this question is about is gone.')

  const note = { kind: 'question', text: answerNote(question, answer), at: new Date().toISOString() }
  lane.notes = [...(lane.notes ?? []), note]
  await saveRun(core, key, record, document.value, document.version)
  return {}
}
