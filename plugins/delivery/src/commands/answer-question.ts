import type { InputOf } from '@imhalawa/forge-catalog'
import { type Asked, Problem } from '@imhalawa/forge-sdk'

import { parseRunAddress } from '../domain/addresses'
import { answerNote, openQuestions } from '../domain/question'
import type { RunRecord } from '../domain/run'
import type { Settings } from '../settings'
import { refuseOldStore, saveRun } from '../store/runs'

export type Answer = InputOf<'answer-question'>

export default async ({ core, settings, address, input }: Asked<Settings, Answer>) => {
  const { question, answer } = input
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
