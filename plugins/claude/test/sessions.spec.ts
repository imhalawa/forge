import { describe, expect, test } from 'bun:test'

import { mergeSession, type Session, stateOf } from '../src/domain/session'
import noticeGoneSessions from '../src/jobs/notice-gone-sessions'
import type { Settings } from '../src/settings'
import { saveSession } from '../src/store/sessions'
import { fakeCore } from './fake-core'

const SETTINGS: Settings = {
  model: '',
  permissionMode: '',
  program: 'claude',
  claudeFolder: '',
  folderAddress: 'git:{folder}',
}

const session: Session = { state: 'waiting', note: 'a question', since: 1, seenAt: 100, follows: [] }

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

  test('words a session that waits, then one that is done', async () => {
    const { core, commits } = fakeCore()
    await saveSession(core, SETTINGS, 'one', { state: 'waiting', title: 'Widget' })

    await saveSession(core, SETTINGS, 'one', { state: 'idle' })

    expect(commits.map(commit => commit.events?.[0]?.data)).toEqual([
      { state: 'waiting', title: 'Widget', text: 'Widget waits for you', show: ['activity', 'toast'] },
      { state: 'idle', title: 'Widget', text: 'Widget is done', show: ['toast'] },
    ])
  })

  test('quotes the question it waits on, and the last line it finished with', async () => {
    const { core, commits } = fakeCore()
    await saveSession(core, SETTINGS, 'one', { state: 'waiting', title: 'Widget', note: 'Shall I push?' })

    await saveSession(core, SETTINGS, 'one', { state: 'idle', note: 'All 4 pass.' })

    expect(commits.map(commit => (commit.events?.[0]?.data as { text: string }).text)).toEqual([
      'Widget waits for you: Shall I push?',
      'Widget: All 4 pass.',
    ])
  })

  test('a new folder replaces the old link', async () => {
    const { core, commits } = fakeCore()
    await saveSession(core, SETTINGS, 'one', { state: 'idle', folder: '/acme-api' })

    await saveSession(core, SETTINGS, 'one', { state: 'idle', folder: '/widget' })

    expect(commits.at(-1)?.unlinks).toEqual([{ from: 'claude:one', name: 'agent.works-on', to: 'git:/acme-api' }])
  })

  test('a session that stopped reporting becomes gone, and the others stay', async () => {
    const { core, documents } = fakeCore()
    await saveSession(core, SETTINGS, 'quiet', { state: 'working', seenAt: 1000 })
    await saveSession(core, SETTINGS, 'busy', { state: 'working' })

    await noticeGoneSessions({ core, settings: SETTINGS, dataFolder: '' })

    expect((documents.get('sessions quiet') as Session).state).toBe('gone')
    expect((documents.get('sessions busy') as Session).state).toBe('working')
  })
})
