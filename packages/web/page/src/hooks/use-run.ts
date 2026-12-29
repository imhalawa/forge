import type { Run } from '@imhalawa/forge-sdk/contributes'
import { useState } from 'react'

import { act, type Failure, toFailure } from '../core-client/core-client'
import { runAt } from '../domain/empty-content'
import { useOpenAddress } from './use-open-address'

export const useRun = (talk: (address: string) => void, address?: string, after?: () => Promise<void>) => {
  const openAddress = useOpenAddress(talk)
  const [problem, setProblem] = useState<Failure>()

  const perform = async (run: Run) => {
    const running = runAt(run, address)
    if (running.method === 'open') return openAddress(running.address)
    await act(running.name, running.address, undefined, running.provider)
    await after?.()
  }
  const onRun = (run: Run) => {
    setProblem(undefined)
    perform(run).catch(error => setProblem(toFailure(error)))
  }

  return { onRun, problem }
}
