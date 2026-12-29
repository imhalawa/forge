import type { Run } from '@imhalawa/forge-sdk/contributes'

import { act } from '../core-client/core-client'
import { runAt } from '../domain/empty-content'
import { useOpenAddress } from './use-open-address'

export const useRun = (talk: (address: string) => void, address?: string) => {
  const openAddress = useOpenAddress(talk)

  return async (run: Run): Promise<void> => {
    const running = runAt(run, address)
    if (running.method === 'open') return openAddress(running.address)
    await act(running.name, running.address)
  }
}
