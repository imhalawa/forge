import { describe, expect, test } from 'bun:test'

import { type ListedSession, resumeSession, startSession } from '../src/adapters/background-sessions'
import type { Run } from '../src/adapters/claude-program'
import type { Settings } from '../src/settings'

const SETTINGS: Settings = {
  model: '',
  permissionMode: '',
  program: 'claude',
  claudeFolder: '',
  folderAddress: 'git:{folder}',
}

const fakeClaude = (listed: ListedSession[], startedByBackground: ListedSession[] = []) => {
  const calls: string[][] = []
  const sessions = [...listed]
  const run: Run = async argumentList => {
    calls.push(argumentList)
    if (argumentList[0] === 'agents') return { exitCode: 0, output: JSON.stringify(sessions), errorOutput: '' }
    if (argumentList[0] !== '--bg') return { exitCode: 0, output: '', errorOutput: '' }

    sessions.push(...startedByBackground)
    const output = startedByBackground.map(session => session.id).join(' ')
    return { exitCode: 0, output, errorOutput: '' }
  }
  return { run, calls }
}

describe('background sessions', () => {
  test('a start passes the brief as one argument and reads the new session id', async () => {
    const claude = fakeClaude([], [{ id: 'aaaa1111', sessionId: 'aaaa1111-full', pid: 1 }])

    const asked = { folder: '/acme-api', title: 'Widget', brief: '-v; rm' }
    const sessionId = await startSession(claude.run, SETTINGS, asked)

    expect(sessionId).toBe('aaaa1111-full')
    expect(claude.calls[1]).toEqual(['--bg', '--name', 'Widget', ' -v; rm'])
  })

  test('a running session is never resumed', async () => {
    const claude = fakeClaude([{ id: 'aaaa1111', sessionId: 'one', pid: 1 }])

    const outcome = await resumeSession(claude.run, 'one', '/acme-api', 'go on')

    expect(outcome).toBe('was-running')
    expect(claude.calls).toHaveLength(1)
  })

  test('a copy made by a resume is stopped', async () => {
    const claude = fakeClaude([{ sessionId: 'one' }], [{ id: 'bbbb2222', sessionId: 'two', pid: 2 }])

    const outcome = await resumeSession(claude.run, 'one', '/acme-api', 'go on')

    expect(outcome).toBe('was-running')
    expect(claude.calls.at(-1)).toEqual(['stop', 'bbbb2222'])
  })
})
