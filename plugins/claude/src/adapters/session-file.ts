import { homedir } from 'node:os'
import { join } from 'node:path'

import type { ChatAddress } from '../domain/session-address'

const READ_BYTES = [500_000, 4_000_000, 32_000_000]

export const claudeFolder = (folder: string): string => folder || join(homedir(), '.claude')

export const pathOf = async ({ sessionId, subAgentId }: ChatAddress, folder: string): Promise<string | undefined> => {
  const name = subAgentId ? `${sessionId}/subagents/agent-${subAgentId}` : sessionId
  const files = new Bun.Glob(`projects/*/${name}.jsonl`)
  try {
    for await (const path of files.scan({ cwd: claudeFolder(folder), absolute: true })) return path
  } catch {
    return undefined
  }
  return undefined
}

const HEAD_BYTES = 500_000
const STARTING_FOLDER = /"cwd":("(?:[^"\\]|\\.)*")/u

export const startingFolderIn = async (path: string): Promise<string | undefined> => {
  const found = STARTING_FOLDER.exec(await Bun.file(path).slice(0, HEAD_BYTES).text())
  return found?.[1] ? JSON.parse(found[1]) as string : undefined
}

export const lastLines = async (path: string, bytes: number): Promise<string[]> => {
  const file = Bun.file(path)
  const start = Math.max(0, file.size - bytes)
  const lines = (await file.slice(start).text()).split('\n')
  return start > 0 ? lines.slice(1) : lines
}

export const linesUntil = async (path: string, isEnough: (lines: string[]) => boolean): Promise<string[]> => {
  const { size } = Bun.file(path)
  let lines: string[] = []
  for (const bytes of READ_BYTES) {
    lines = await lastLines(path, bytes)
    if (bytes >= size || isEnough(lines)) break
  }
  return lines
}
