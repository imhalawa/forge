import { describe, expect, test } from 'bun:test'

import { handleMessage } from '../src/contracts/confirm-message-handled'
import { sendMessage } from '../src/contracts/send-session-message'
import type { Settings } from '../src/settings'
import { readMessage, waitingMessages } from '../src/store/messages'
import { saveSession } from '../src/store/sessions'
import { fakeCore } from './fake-core'

const SETTINGS: Settings = { model: '', permissionMode: '', program: 'claude', folderAddress: 'git:{folder}' }

const never = async () => {
  throw new Error('Claude must not be run')
}

describe('waiting messages', () => {
  test('a message for a live session waits until it is handled', async () => {
    const { core } = fakeCore()
    await saveSession(core, SETTINGS, 'one', { state: 'idle', isReported: true })

    const answer = await sendMessage({ core, settings: SETTINGS, run: never }, 'one', 'go on')
    const [message] = await waitingMessages(core, 'one')

    expect(answer.isDelivered).toBe(false)
    expect(message?.text).toBe('go on')

    await handleMessage(core, { session: 'one', message: message!.id })
    expect(await waitingMessages(core, 'one')).toEqual([])
  })

  test('a message the session refused is kept with the reason, and not sent again', async () => {
    const { core } = fakeCore()
    await saveSession(core, SETTINGS, 'one', { state: 'idle', isReported: true })
    await sendMessage({ core, settings: SETTINGS, run: never }, 'one', 'go on')
    const [message] = await waitingMessages(core, 'one')

    await handleMessage(core, { session: 'one', message: message!.id, problem: 'refused' })

    expect(await waitingMessages(core, 'one')).toEqual([])
    expect((await readMessage(core, 'one', message!.id))?.problem).toBe('refused')
  })
})
