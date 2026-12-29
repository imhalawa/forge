import { useState } from 'react'

import { act, type Failure, toFailure } from '../core-client/core-client'
import { withAdded } from '../domain/attachments'
import { CHAT_QUERY } from '../domain/asking-agents'
import type { Chat, WaitingMessage } from '../domain/chat'
import { useAsked } from './use-asked'

const WAITING_QUERY = 'read-session-messages'

export const useChat = (address: string | undefined, isSubAgent = false) => {
  const method = address ? 'request' : undefined
  const chat = useAsked<Chat | null>(method, { name: CHAT_QUERY, address })
  const waitingMethod = isSubAgent ? undefined : method
  const waiting = useAsked<{ messages: WaitingMessage[] }>(waitingMethod, { name: WAITING_QUERY, address })
  const [drafts, setDrafts] = useState<Record<string, string>>({})
  const [isSending, setIsSending] = useState(false)
  const [failure, setFailure] = useState<{ address: string; problem: Failure }>()

  const draft = address ? drafts[address] ?? '' : ''
  const write = (text: string) => {
    if (address) setDrafts(before => ({ ...before, [address]: text }))
  }

  const attached = (markdown: string) => {
    if (address) setDrafts(before => ({ ...before, [address]: withAdded(before[address] ?? '', markdown) }))
  }

  const send = async () => {
    if (!address || !draft.trim() || isSending) return
    setIsSending(true)
    setFailure(undefined)
    try {
      await act('send-session-message', address, { text: draft.trim() })
      setDrafts(before => (before[address] === draft ? { ...before, [address]: '' } : before))
      await Promise.all([chat.reload(), waiting.reload()])
    } catch (error) {
      setFailure({ address, problem: toFailure(error) })
    } finally {
      setIsSending(false)
    }
  }

  const takeBack = async (id: number): Promise<boolean> => {
    if (!address) return false
    setFailure(undefined)
    try {
      await act('withdraw-waiting-message', address, { message: id })
      await waiting.reload()
      return true
    } catch (error) {
      setFailure({ address, problem: toFailure(error) })
      return false
    }
  }

  const editWaiting = async ({ id, text }: WaitingMessage) => {
    if (await takeBack(id)) attached(text)
  }

  return {
    isRead: chat.value !== undefined,
    items: chat.value?.items ?? [],
    partial: chat.value?.partial,
    steps: chat.value?.steps ?? [],
    waiting: waiting.value?.messages ?? [],
    problem: failure?.address === address ? failure?.problem : chat.problem,
    draft,
    write,
    attached,
    send,
    takeBack,
    editWaiting,
    isSending,
  }
}

export type OpenChat = ReturnType<typeof useChat>
