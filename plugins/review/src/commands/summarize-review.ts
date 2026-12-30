import { type Asked, Problem } from '@imhalawa/forge-sdk'
import { anything, fields, list, text, type ValueOf } from '@imhalawa/forge-sdk/shapes'
import { render } from 'pele'

import { addressOf } from '../adapters/folder-address'
import { type ReviewedFolder, reviewedFolder } from '../adapters/reviewed-folder'
import { unknownPaths, versionsIn } from '../domain/summary'
import type { Settings } from '../settings'
import { saveSummary } from '../store/summaries'

export const about = [
  'Writes the overview of a change that the review shows: a Mermaid flowchart of how the flow works now,',
  'how it works in words, why, and the files in named groups in the order to read them.',
].join(' ')
export const answersFor = ['git']
const summarized = fields({ path: text, line: text })
export const input = fields({
  flow: text,
  what: text,
  why: text,
  groups: list(fields({ name: text, files: list(summarized) })),
})
export const output = anything
export const forAgents = true

type Input = ValueOf<typeof input>

const flowMistake = (flow: string): string | undefined => {
  try {
    render(flow)
    return undefined
  } catch (error) {
    return error instanceof Error ? error.message : String(error)
  }
}

export const summarize = async (reviewed: ReviewedFolder, summary: Input) => {
  const { core, folder } = reviewed
  const mistake = flowMistake(summary.flow)
  if (mistake) throw new Problem('refused', `The flowchart cannot be drawn: ${mistake}`)
  const files = await reviewed.readFiles()
  const unknown = unknownPaths(summary, files)
  if (unknown.length > 0) throw new Problem('refused', `Not in the change: ${unknown.join(', ')}`)

  const { branch } = await reviewed.readBranch()
  await saveSummary(core, folder, branch, { ...summary, versions: versionsIn(files) })
  await core.changed(addressOf(folder))
  return {}
}

export default async (asked: Asked<Settings, Input>) => summarize(await reviewedFolder(asked), asked.input)
