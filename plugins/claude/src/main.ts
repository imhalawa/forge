import { Plugin } from '@imhalawa/forge-sdk'

import { confirmMessageHandled } from './contracts/confirm-message-handled'
import { readSession } from './contracts/read-session'
import { readSessionMessages } from './contracts/read-session-messages'
import { readTreeNode } from './contracts/read-tree-node'
import { reportSessionState } from './contracts/report-session-state'
import { sendSessionMessage } from './contracts/send-session-message'
import { startSession } from './contracts/start-session'
import { stopSession } from './contracts/stop-session'
import { useAgentTool } from './contracts/use-agent-tool'
import { mirrorOldSessions } from './jobs/mirror-old-sessions'
import type { Settings } from './settings'

const MIRROR_SECONDS = 15

const plugin = new Plugin<Settings>()

plugin
  .offer('read-tree-node', readTreeNode)
  .offer('read-session', readSession)
  .offer('read-session-messages', readSessionMessages)
  .offer('start-session', startSession)
  .offer('send-session-message', sendSessionMessage)
  .offer('stop-session', stopSession)
  .offer('use-agent-tool', useAgentTool)
  .offer('report-session-state', reportSessionState)
  .offer('confirm-message-handled', confirmMessageHandled)
  .every(MIRROR_SECONDS, ({ core, settings }) => mirrorOldSessions(core, settings))
  .start()
