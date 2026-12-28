import { stat } from 'node:fs/promises'
import { basename } from 'node:path'

import type { SubAgentFacts, SubAgentFile } from '../domain/sub-agent'
import { claudeFolder } from './session-file'

const FACTS_END = '.meta.json'
const FILE_START = 'agent-'
const MOST_SUB_AGENTS = 60
const MILLISECONDS = 1000

export type FoundSubAgent = SubAgentFile & { path: string }

const readOne = async (factsPath: string): Promise<FoundSubAgent | undefined> => {
  const path = factsPath.replace(FACTS_END, '.jsonl')
  try {
    const facts = (await Bun.file(factsPath).json()) as SubAgentFacts
    const { birthtimeMs, mtimeMs } = await stat(path)
    const id = basename(path, '.jsonl').slice(FILE_START.length)
    return { id, facts, path, startedAt: birthtimeMs / MILLISECONDS, changedAt: mtimeMs / MILLISECONDS }
  } catch {
    return undefined
  }
}

export const subAgentFiles = async (sessionId: string, folder: string): Promise<FoundSubAgent[]> => {
  const files = new Bun.Glob(`projects/*/${sessionId}/subagents/${FILE_START}*${FACTS_END}`)
  const paths: string[] = []
  try {
    for await (const path of files.scan({ cwd: claudeFolder(folder), absolute: true })) paths.push(path)
  } catch {
    return []
  }

  const found = (await Promise.all(paths.map(readOne))).filter(file => file !== undefined)
  return found.toSorted((one, two) => two.changedAt - one.changedAt).slice(0, MOST_SUB_AGENTS)
}
