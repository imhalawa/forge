import { homedir } from 'node:os'
import { join } from 'node:path'

import type { ChatAddress } from '../domain/session-address'

const NEWEST_BYTES = 2_000_000

export const claudeFolder = (folder: string): string => folder || join(homedir(), '.claude')

const pathOf = async ({ sessionId, subAgentId }: ChatAddress, folder: string): Promise<string | undefined> => {
  const name = subAgentId ? `${sessionId}/subagents/agent-${subAgentId}` : sessionId
  const files = new Bun.Glob(`projects/*/${name}.jsonl`)
  try {
    for await (const path of files.scan({ cwd: claudeFolder(folder), absolute: true })) return path
  } catch {
    return undefined
  }
  return undefined
}

export const lastLines = async (path: string, bytes = NEWEST_BYTES): Promise<string[]> => {
  const file = Bun.file(path)
  const start = Math.max(0, file.size - bytes)
  const lines = (await file.slice(start).text()).split('\n')
  return start > 0 ? lines.slice(1) : lines
}

export const newestLines = async (chat: ChatAddress, folder: string): Promise<string[] | undefined> => {
  const path = await pathOf(chat, folder)
  return path ? lastLines(path) : undefined
}
