import { Plugin, type PluginContext } from '../../../packages/sdk/src'

import { send, start, stop, type Start } from './actions'
import { sessionIdOf } from './addresses'
import { mirrorOldStore } from './mirror'
import { toNode } from './node'
import { report, type Report } from './report'
import { runnerFor } from './runner'
import { readSession, stateOf } from './sessions'
import { askTool, chooseSession, handleMessage, messagesFor, type Handled } from './tools'
import type { Settings } from './types'

const MIRROR_SECONDS = 15

const plugin = new Plugin<Settings>('claude', '1.1.0')

const doing = ({ core, settings }: PluginContext<Settings>) => ({ core, settings, run: runnerFor(settings.program) })

plugin
  .offer('read-tree-node', async ({ address, core }) => {
    const sessionId = sessionIdOf(address)
    const stored = await readSession(core, sessionId)
    return stored ? toNode(sessionId, stored.value) : undefined
  })
  .offer('read-session', async ({ address, core }) => {
    const stored = await readSession(core, sessionIdOf(address))
    if (!stored) return undefined
    const { since, note, title, folder } = stored.value
    return { state: stateOf(stored.value), since, note, title, folder }
  })
  .offer('read-session-messages', async ({ address, core }) => {
    const messages = await messagesFor(core, sessionIdOf(address))
    return { messages }
  })
  .offer('start-session', asked => start(doing(asked), asked.input as Start))
  .offer('send-session-message', asked => send(doing(asked), sessionIdOf(asked.address), asked.input.text))
  .offer('stop-session', asked => stop(doing(asked), sessionIdOf(asked.address)))
  .offer('use-agent-tool', async ({ address, core, input }) => {
    const askedSession = address ? sessionIdOf(address) : undefined
    const sessionId = await chooseSession(core, askedSession)
    return askTool(core, sessionId, input.tool, input.input)
  })
  .offer('report-session-state', ({ core, settings, input }) => report(core, settings, input as Report))
  .offer('confirm-message-handled', async ({ core, input }) => {
    await handleMessage(core, input as Handled)
    return {}
  })
  .every(MIRROR_SECONDS, ({ core, settings }) => mirrorOldStore(core, settings))
  .start()
