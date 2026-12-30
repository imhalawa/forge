import { type Failure, type Shell, toFailure, withAdded } from '@imhalawa/forge-web/ui'
import { useState, useSyncExternalStore } from 'react'

import type { Chat, WaitingMessage } from '@imhalawa/forge-sdk/work/session-chat'
import { createDrafts } from '../domain/drafts'

const WAITING_QUERY = 'read-session-messages'
const CHAT_QUERY = 'read-session-chat'

export const drafts = createDrafts()

export const useChat = (shell: Shell, address: string | undefined, isSubAgent = false) => {
  const chat = shell.useAsk<Chat | null>(address ? CHAT_QUERY : undefined, address)
  const waitingQuery = address && !isSubAgent ? WAITING_QUERY : undefined
  const waiting = shell.useAsk<{ messages: WaitingMessage[] }>(waitingQuery, address)
  const draft = useSyncExternalStore(drafts.subscribe, () => (address ? drafts.of(address) : ''))
  const [isSending, setIsSending] = useState(false)
  const [failure, setFailure] = useState<{ address: string; problem: Failure }>()

  const write = (text: string) => {
    if (address) drafts.change(address, () => text)
  }

  const attached = (markdown: string) => {
    if (address) drafts.change(address, before => withAdded(before, markdown))
  }

  const send = async () => {
    if (!address || !draft.trim() || isSending) return
    setIsSending(true)
    setFailure(undefined)
    try {
      await shell.act('send-session-message', address, { text: draft.trim() })
      drafts.change(address, before => (before === draft ? '' : before))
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
      await shell.act('withdraw-waiting-message', address, { message: id })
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
