import { describe, expect, test } from 'bun:test'

import { handleMessage } from '../src/contracts/confirm-message-handled'
import { messagesFor } from '../src/contracts/read-session-messages'
import { sendMessage } from '../src/contracts/send-session-message'
import { askTool, chooseSession } from '../src/contracts/use-agent-tool'
import type { Settings } from '../src/settings'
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
    const [message] = await messagesFor(core, 'one')

    expect(answer.isDelivered).toBe(false)
    expect(message?.text).toBe('go on')

    await handleMessage(core, { session: 'one', message: message!.id })
    expect(await messagesFor(core, 'one')).toEqual([])
  })

  test('a tool resolves when the session says what came of it', async () => {
    const { core } = fakeCore()
    const asked = askTool(core, 'one', 'mcp__acme__widget', {})
    await Bun.sleep(1)
    const [message] = await messagesFor(core, 'one')

    await handleMessage(core, { session: 'one', message: message!.id, result: 'done' })

    expect(await asked).toEqual({ result: 'done' })
    expect(await messagesFor(core, 'one')).toEqual([])
  })

  test('a tool that nobody takes is removed, so it never runs later', async () => {
    const { core, documents } = fakeCore()

    const asked = askTool(core, 'one', 'mcp__acme__widget', {}, 5)

    await expect(asked).rejects.toThrow('in time')
    expect(documents.size).toBe(0)
  })

  test('a tool is refused when no session with the session part is live', async () => {
    const { core } = fakeCore()
    await saveSession(core, SETTINGS, 'old', { state: 'idle' })

    await expect(chooseSession(core)).rejects.toThrow('Open a Claude session to read this.')
  })
})
