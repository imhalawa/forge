import { describe, expect, test } from 'bun:test'

import { mergeSession, type Session, stateOf } from '../src/domain/session'
import { mirrorSessions, type OldSession } from '../src/jobs/mirror-old-sessions'
import type { Settings } from '../src/settings'
import { saveSession } from '../src/store/sessions'
import { fakeCore } from './fake-core'

const SETTINGS: Settings = { model: '', permissionMode: '', program: 'claude', folderAddress: 'git:{folder}' }

const session: Session = { state: 'waiting', note: 'a question', since: 1, seenAt: 100, isReported: true, follows: [] }

describe('session state', () => {
  test('a session not seen for two minutes is gone', () => {
    expect(stateOf(session, 219)).toBe('waiting')
    expect(stateOf(session, 221)).toBe('gone')
  })

  test('the same state again keeps its note and since', () => {
    const merged = mergeSession(session, { state: 'waiting' }, 150)

    expect(merged.note).toBe('a question')
    expect(merged.since).toBe(1)
  })

  test('a new folder replaces the old link', async () => {
    const { core, commits } = fakeCore()
    await saveSession(core, SETTINGS, 'one', { state: 'idle', folder: '/acme-api' })

    await saveSession(core, SETTINGS, 'one', { state: 'idle', folder: '/widget' })

    expect(commits.at(-1)?.unlinks).toEqual([{ from: 'claude:one', name: 'agent.works-on', to: 'git:/acme-api' }])
  })

  test('the old store never overwrites a session that reports itself', async () => {
    const { core, documents } = fakeCore()
    await saveSession(core, SETTINGS, 'one', { state: 'working', isReported: true, seenAt: 1000 })
    const old: OldSession = { id: 'one', folder: '/acme-api', seenAt: 1005, state: 'idle', note: '', since: 1 }

    await mirrorSessions(core, SETTINGS, [old], 1010)

    expect((documents.get('sessions one') as Session).state).toBe('working')
  })
})
