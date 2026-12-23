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

const plugin = new Plugin<Settings>('claude', '1.0.0')

const doing = ({ core, settings }: PluginContext<Settings>) => ({ core, settings, run: runnerFor(settings.program) })

plugin
  .offer('tree.node@1', async ({ address, core }) => {
    const sessionId = sessionIdOf(address)
    const stored = await readSession(core, sessionId)
    return stored ? toNode(sessionId, stored.value) : undefined
  })
  .offer('agent.state@1', async ({ address, core }) => {
    const stored = await readSession(core, sessionIdOf(address))
    if (!stored) return undefined
    const { since, note, title, folder } = stored.value
    return { state: stateOf(stored.value), since, note, title, folder }
  })
  .offer('agent.messages@1', async ({ address, core }) => {
    const messages = await messagesFor(core, sessionIdOf(address))
    return { messages }
  })
  .offer('agent.start@1', asked => start(doing(asked), asked.input as Start))
  .offer('agent.send@1', asked => send(doing(asked), sessionIdOf(asked.address), asked.input.text))
  .offer('agent.stop@1', asked => stop(doing(asked), sessionIdOf(asked.address)))
  .offer('agent.tool@1', async ({ address, core, input }) => {
    const askedSession = address ? sessionIdOf(address) : undefined
    const sessionId = await chooseSession(core, askedSession)
    return askTool(core, sessionId, input.tool, input.input)
  })
  .offer('agent.report@1', ({ core, settings, input }) => report(core, settings, input as Report))
  .offer('agent.handled@1', async ({ core, input }) => {
    await handleMessage(core, input as Handled)
    return {}
  })
  .every(MIRROR_SECONDS, ({ core, settings }) => mirrorOldStore(core, settings))
  .start()
