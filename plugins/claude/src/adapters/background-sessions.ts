import { Problem } from '@imhalawa/forge-sdk'
import { statSync } from 'node:fs'

import type { Settings } from '../settings'
import type { Ran, Run } from './claude-program'

export type ListedSession = {
  id?: string
  sessionId: string
  pid?: number
}

type Resumed = 'resumed' | 'was-running'

const NO_ID = 'The session started, but Forge could not read its id. Run `claude agents` to find it.'

export const isFolder = (path: string): boolean => statSync(path, { throwIfNoEntry: false })?.isDirectory() ?? false

const checked = (ran: Ran): Ran => {
  if (ran.exitCode === 0) return ran
  const why = ran.errorOutput.trim() || ran.output.trim()
  throw new Problem('refused', `Claude Code failed: ${why}`)
}

const asPrompt = (text: string): string => (text.startsWith('-') ? ` ${text}` : text)

export const listSessions = async (run: Run): Promise<ListedSession[]> => {
  const { output } = checked(await run(['agents', '--json', '--all']))
  try {
    return JSON.parse(output) as ListedSession[]
  } catch {
    throw new Problem('failed', 'Could not read the list of Claude Code sessions.')
  }
}

const newSessionNamedIn = async (run: Run, before: ListedSession[], output: string): Promise<ListedSession[]> => {
  const known = new Set(before.map(session => session.sessionId))
  const after = await listSessions(run)
  return after.filter(session => !known.has(session.sessionId) && session.id && output.includes(session.id))
}

export const startSession = async (
  run: Run,
  settings: Settings,
  { folder, title, brief }: { folder: string; title: string; brief: string },
): Promise<string> => {
  const model = settings.model ? ['--model', settings.model] : []
  const permissionMode = settings.permissionMode ? ['--permission-mode', settings.permissionMode] : []
  const before = await listSessions(run)

  const argumentList = ['--bg', '--name', title, ...model, ...permissionMode, asPrompt(brief)]
  const { output } = checked(await run(argumentList, folder))

  const [started] = await newSessionNamedIn(run, before, output)
  if (started) return started.sessionId
  throw new Problem('failed', NO_ID)
}

export const resumeSession = async (run: Run, sessionId: string, folder: string, text: string): Promise<Resumed> => {
  const before = await listSessions(run)
  const isRunning = before.some(session => session.sessionId === sessionId && session.pid !== undefined)
  if (isRunning) return 'was-running'

  const { output } = checked(await run(['--bg', '--resume', sessionId, asPrompt(text)], folder))

  const started = await newSessionNamedIn(run, before, output)
  const copy = started.find(session => session.sessionId !== sessionId)
  if (!copy?.id) return 'resumed'

  checked(await run(['stop', copy.id]))
  return 'was-running'
}

export const stopSession = async (run: Run, sessionId: string): Promise<void> => {
  const sessions = await listSessions(run)
  const listed = sessions.find(session => session.sessionId === sessionId)
  if (!listed?.id) throw new Problem('refused', 'Forge can only stop background sessions. Stop this one where it '
    + 'is running.')

  checked(await run(['stop', listed.id]))
}
