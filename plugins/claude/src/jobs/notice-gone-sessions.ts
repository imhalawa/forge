import type { PluginContext } from '@imhalawa/forge-sdk'

import { nowInSeconds, type Session, stateOf } from '../domain/session'
import type { Settings } from '../settings'
import { saveSession, SESSIONS } from '../store/sessions'

export const everySeconds = 15

export default async ({ core, settings }: PluginContext<Settings>): Promise<void> => {
  const documents = await core.list<Session>(SESSIONS)
  const now = nowInSeconds()

  for (const { key, value: session } of documents) {
    if (session.state === 'gone' || stateOf(session, now) !== 'gone') continue
    await saveSession(core, settings, key, { state: 'gone' })
  }
}
