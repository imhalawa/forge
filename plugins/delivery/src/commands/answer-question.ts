import { type Asked, Problem } from '@imhalawa/forge-sdk'
import { anything, fields, text, type ValueOf } from '@imhalawa/forge-sdk/shapes'

import { mergeChange } from '../adapters/merge-change'
import { parseRunAddress } from '../domain/addresses'
import { answerNote, openQuestions } from '../domain/question'
import { settledLane } from '../domain/settled-lane'
import type { Lane, RunRecord } from '../domain/run'
import type { Settings } from '../settings'
import { updateRun } from '../store/runs'

export const about = 'Records your answer to an open question.'
export const input = fields({ question: text, answer: text })
export const output = anything

export type Answer = ValueOf<typeof input>

export default async ({ core, settings, address, input }: Asked<Settings, Answer>) => {
  const { question, answer } = input
  const { key } = parseRunAddress(address)
  const document = await core.get<RunRecord>('runs', key)
  const open = document ? openQuestions({ key, record: document.value }) : []
  const asked = open.find(candidate => candidate.id === question)
  if (!document || !asked) throw new Problem('refused', 'This question is no longer open.')

  const lane = document.value.lanes.find(candidate => candidate.pr === asked.part && candidate.state !== 'dropped')
  if (!lane) throw new Problem('refused', 'The part this question is about no longer exists.')

  const settled = settledLane(lane, answer)
  if (settled?.state === 'merged') await mergeChange(core, settings, lane.prUrl)

  const note = { kind: 'question', text: answerNote(question, answer), at: new Date().toISOString() }
  const answered = (current: Lane): Lane => ({ ...current, ...settled, notes: [...(current.notes ?? []), note] })
  await updateRun(core, key, record => ({
    ...record,
    lanes: record.lanes.map(current => (current.id === lane.id ? answered(current) : current)),
  }))
  return {}
}
