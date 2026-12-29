import { useState } from 'react'
import type { CommandAction, NodeAction } from '@imhalawa/forge-sdk/work/tree-node'

import { act, type Failure, toFailure } from '../core-client/core-client'
import { useOpenAddress } from './use-open-address'

export type Asking = { title: string; text: string; yes: string; run: () => void }

export type Press = (action: NodeAction, address: string) => void

export const useActions = (reload: () => Promise<void>, talk?: (address: string) => void) => {
  const [isBusy, setIsBusy] = useState(false)
  const [failure, setFailure] = useState<Failure>()
  const [question, setQuestion] = useState<Asking>()

  const openAddress = useOpenAddress(talk)

  const perform = async (action: CommandAction, address: string) => {
    setIsBusy(true)
    setFailure(undefined)
    try {
      await act(action.command, address, action.input)
      await reload()
    } catch (error) {
      setFailure(toFailure(error))
    } finally {
      setIsBusy(false)
    }
  }

  const press: Press = (action, address) => {
    if ('open' in action) return openAddress(action.open)
    const run = () => void perform(action, address)
    if (!action.confirm) return run()
    setQuestion({ title: action.label, text: action.confirm, yes: action.label, run })
  }

  return { press, isBusy, failure, question, close: () => setQuestion(undefined) }
}
