import { useState } from 'react'

import { act, type Failure, toFailure } from '../core-client/core-client'
import { CHAT_QUERY } from '../domain/asking-agents'
import { REVIEW_QUERY } from '../domain/plugin-needs'
import type { NodeAction } from '../domain/tree-node'

export type Asking = { title: string; text: string; yes: string; run: () => void }

export type Press = (action: NodeAction, address: string) => void

export const useActions = (reload: () => Promise<void>, talk?: (address: string) => void) => {
  const [isBusy, setIsBusy] = useState(false)
  const [failure, setFailure] = useState<Failure>()
  const [question, setQuestion] = useState<Asking>()

  const perform = async (action: NodeAction, address: string) => {
    setIsBusy(true)
    setFailure(undefined)
    try {
      await act(action.request, address, action.input)
      await reload()
    } catch (error) {
      setFailure(toFailure(error))
    } finally {
      setIsBusy(false)
    }
  }

  const press: Press = (action, address) => {
    if (action.request === REVIEW_QUERY) {
      location.hash = `#/review/${encodeURIComponent(address)}`
      return
    }
    if (action.request === CHAT_QUERY) return talk?.(address)
    const run = () => void perform(action, address)
    if (!action.confirm) return run()
    setQuestion({ title: action.label, text: action.confirm, yes: action.label, run })
  }

  return { press, isBusy, failure, question, close: () => setQuestion(undefined) }
}
