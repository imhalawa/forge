import { type Failure, type Shell, toFailure } from '@imhalawa/forge-web/ui'
import { useState } from 'react'

import { type Answer, type Prompt, waitingOf } from '../domain/prompt'

export const usePrompts = (shell: Shell, address: string | undefined, isSubAgent = false) => {
  const query = address && !isSubAgent ? 'read-session-prompts' : undefined
  const asked = shell.useAsk<{ prompts: Prompt[] }>(query, address)
  const [failure, setFailure] = useState<{ address: string; problem: Failure }>()
  const { prompt, waiting } = waitingOf(asked.value?.prompts ?? [])

  const answer = async (said: Answer) => {
    if (!address || !prompt) return
    setFailure(undefined)
    try {
      await shell.act('answer-session-prompt', address, { prompt: prompt.id, ...said })
    } catch (error) {
      setFailure({ address, problem: toFailure(error) })
    }
    await asked.reload()
  }

  return { prompt, waiting, answer, problem: failure?.address === address ? failure?.problem : asked.problem }
}
