import type { EngineInterface } from 'claude-code'

import { act, addressOf } from '../adapters/core-client'

const EVERY_MILLISECONDS = 400

let written = ''
let toldAt = 0
let telling: Promise<unknown> = Promise.resolve()

function tell($: EngineInterface, text: string): void {
  telling = telling
    .then(async () => {
      const session = await $.session.id()
      await act($, 'report-reply-text', addressOf(session), { session, text })
    })
    .catch(() => undefined)
}

export function wrote($: EngineInterface, text: string): void {
  written += text
  if (Date.now() - toldAt < EVERY_MILLISECONDS) return
  toldAt = Date.now()
  tell($, written)
}

export function wroteRest($: EngineInterface): void {
  if (written) tell($, written)
}

export function wroteAll($: EngineInterface): void {
  if (!written) return
  written = ''
  toldAt = 0
  tell($, '')
}

export async function reportCommands($: EngineInterface): Promise<void> {
  const session = await $.session.id()
  const listed = await $.command.list()
  const commands = listed.map(({ name, description }) => ({ name, description }))
  await act($, 'report-session-commands', addressOf(session), { session, commands })
}
