import type { Core } from '@imhalawa/forge-sdk'

import { addressOf } from '../domain/session-address'

export type SlashCommand = {
  name: string
  description: string
}

const REPLIES = 'replies'
const COMMANDS = 'commands'

export const keepReply = async (core: Core, sessionId: string, text: string): Promise<void> => {
  if (text) await core.put(REPLIES, sessionId, { text })
  else await core.delete(REPLIES, sessionId)
  await core.changed(addressOf(sessionId))
}

export const readReply = async (core: Core, sessionId: string): Promise<string | undefined> =>
  (await core.get<{ text: string }>(REPLIES, sessionId))?.value.text

export const keepCommands = async (core: Core, sessionId: string, commands: SlashCommand[]): Promise<void> => {
  await core.put(COMMANDS, sessionId, { commands })
}

export const readCommands = async (core: Core, sessionId: string): Promise<SlashCommand[]> =>
  (await core.get<{ commands: SlashCommand[] }>(COMMANDS, sessionId))?.value.commands ?? []
