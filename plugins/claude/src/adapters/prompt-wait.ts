import type { Core } from '@imhalawa/forge-sdk'

import type { Answer } from '../domain/prompt'
import { addressOf } from '../domain/session-address'
import { type Decision, decisionFor, type Hooked } from '../domain/decision'

type Shown = {
  id: string
  tool: string
  input: unknown
  answer?: Answer
}

export type Waiting = {
  id: string
  pause: () => Promise<unknown>
}

const READS_PER_SIGN_OF_LIFE = 5

const act = (core: Core, name: string, input: object): Promise<unknown> =>
  core.request(name, { input, commandId: crypto.randomUUID() })

export const withdraw = (core: Core, { session_id }: Hooked, id: string): Promise<unknown> =>
  act(core, 'withdraw-session-prompts', { session: session_id, prompt: id })

export const waitForAnswer = async (core: Core, hooked: Hooked, waiting: Waiting): Promise<Decision | undefined> => {
  const { session_id: session, tool_name: tool, tool_input: input, agent_id } = hooked
  const { id, pause } = waiting
  await act(core, 'open-session-prompt', { session, prompt: id, tool, input, isFromSubAgent: Boolean(agent_id) })

  const isSame = (shown: Shown): boolean => shown.tool === tool && Bun.deepEquals(shown.input, input)
  const look = async (read: number): Promise<{ decision?: Decision } | undefined> => {
    const address = addressOf(session)
    const { prompts } = await core.request('read-session-prompts', { address }) as { prompts: Shown[] }
    const shown = prompts.find(one => one.id === id)
    if (!shown) return {}

    if (shown.answer) {
      await withdraw(core, hooked, id).catch(() => undefined)
      return { decision: isSame(shown) ? decisionFor(hooked, shown.answer) : undefined }
    }
    if (read % READS_PER_SIGN_OF_LIFE === 0) await act(core, 'keep-session-prompt', { session, prompt: id })
    return undefined
  }

  for (let read = 1; ; read += 1) {
    const ended = await look(read).catch(() => undefined)
    if (ended) return ended.decision
    await pause()
  }
}
