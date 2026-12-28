import { homedir } from 'node:os'
import { join } from 'node:path'

const NEWEST_BYTES = 2_000_000

const pathOf = async (sessionId: string, folder: string): Promise<string | undefined> => {
  const files = new Bun.Glob(`projects/*/${sessionId}.jsonl`)
  try {
    for await (const path of files.scan({ cwd: folder, absolute: true })) return path
  } catch {
    return undefined
  }
  return undefined
}

export const newestLines = async (sessionId: string, folder: string): Promise<string[] | undefined> => {
  const path = await pathOf(sessionId, folder || join(homedir(), '.claude'))
  if (!path) return undefined

  const file = Bun.file(path)
  const start = Math.max(0, file.size - NEWEST_BYTES)
  const lines = (await file.slice(start).text()).split('\n')
  return start > 0 ? lines.slice(1) : lines
}
