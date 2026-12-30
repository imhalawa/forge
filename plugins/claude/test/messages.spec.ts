import { describe, expect, test } from 'bun:test'

import { handleMessage } from '../src/commands/confirm-message-handled'
import { interrupt } from '../src/commands/interrupt-session'
import { sendMessage } from '../src/commands/send-session-message'
import readWaiting from '../src/queries/read-session-messages'
import type { Settings } from '../src/settings'
import { readMessage, waitingMessages } from '../src/store/messages'
import { readSession, saveSession } from '../src/store/sessions'
import { fakeCore } from './fake-core'

const SETTINGS: Settings = {
  model: '',
  permissionMode: '',
  program: 'claude',
  claudeFolder: '',
  folderAddress: 'git:{folder}',
}

const never = async () => {
  throw new Error('Claude must not be run')
}

describe('waiting messages', () => {
  test('a stopped reply is asked of the session without changing how it is doing', async () => {
    const { core } = fakeCore()
    await saveSession(core, SETTINGS, 'one', { state: 'working' })

    await interrupt(core, SETTINGS, 'one')
    const asked = await readWaiting({ core, address: 'claude:one' } as Parameters<typeof readWaiting>[0])

    expect(asked.interruptAt).toBeGreaterThan(0)
    expect((await readSession(core, 'one'))?.value.state).toBe('working')
  })

  test('a message for a live session waits until it is handled', async () => {
    const { core } = fakeCore()
    await saveSession(core, SETTINGS, 'one', { state: 'idle' })

    const answer = await sendMessage({ core, settings: SETTINGS, run: never }, 'one', { text: 'go on' })
    const [message] = await waitingMessages(core, 'one')

    expect(answer.isDelivered).toBe(false)
    expect(message?.text).toBe('go on')

    await handleMessage(core, { session: 'one', message: message!.id })
    expect(await waitingMessages(core, 'one')).toEqual([])
  })

  test('a message the session refused is kept with the reason, and not sent again', async () => {
    const { core } = fakeCore()
    await saveSession(core, SETTINGS, 'one', { state: 'idle' })
    await sendMessage({ core, settings: SETTINGS, run: never }, 'one', { text: 'go on' })
    const [message] = await waitingMessages(core, 'one')

    await handleMessage(core, { session: 'one', message: message!.id, problem: 'refused' })

    expect(await waitingMessages(core, 'one')).toEqual([])
    expect((await readMessage(core, 'one', message!.id))?.problem).toBe('refused')
  })
})
