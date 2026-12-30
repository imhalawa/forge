import type { ThreadMessageLike } from '@assistant-ui/react'

import { type ChatItem, millisecondsOf, type WaitingMessage } from '@imhalawa/forge-sdk/work/session-chat'

type Part = Exclude<ThreadMessageLike['content'], string>[number]

export type CallState = 'done' | 'failed' | 'running' | 'left'

export type ShownCall = ChatItem & {
  state: CallState
}

const SHOWN_PARTS = 2

export const callStateOf = ({ isDone, isError }: ChatItem, isLive: boolean): CallState => {
  if (isDone) return isError ? 'failed' : 'done'
  return isLive ? 'running' : 'left'
}

export const shortPath = (path: string): string => path.split('/').filter(Boolean).slice(-SHOWN_PARTS).join('/')

export const labelOf = (text: string): string => (text.startsWith('/') ? shortPath(text) : text)

export const stillWaiting = (items: ChatItem[], waiting: WaitingMessage[]): WaitingMessage[] => {
  const unread = items.filter(item => item.kind === 'you')
  return waiting.filter(({ id, text }) => {
    const read = unread.findIndex(item => item.text === text && Date.parse(item.at ?? '') >= millisecondsOf(id))
    if (read < 0) return true
    unread.splice(read, 1)
    return false
  })
}

const partOf = (item: ChatItem, isLive: boolean): Part => {
  if (item.kind === 'thinking') return { type: 'reasoning', text: item.text }
  if (item.kind !== 'tool') return { type: 'text', text: item.text }
  return {
    type: 'tool-call',
    toolCallId: item.id,
    toolName: item.tool ?? '',
    args: {},
    result: item.isDone ? item.output ?? '' : undefined,
    artifact: { ...item, state: callStateOf(item, isLive) },
  }
}

export const saidNews = (items: ChatItem[]) => items
  .filter(item => item.kind === 'agent')
  .map(({ id, text }) => ({ id, words: `Agent: ${text}` }))

const dateOf = (at: string | undefined): Date | undefined => (at ? new Date(at) : undefined)

export const withPartial = (items: ChatItem[], partial?: string): ChatItem[] => {
  const said = items.findLast(item => item.kind === 'agent')?.text
  if (!partial || said?.startsWith(partial.trim())) return items
  return [...items, { id: 'partial', kind: 'agent', text: partial }]
}

export const threadOf = (items: ChatItem[], waiting: WaitingMessage[], isWorking = false): ThreadMessageLike[] => {
  const turns: ChatItem[][] = []
  for (const item of items) {
    const turn = turns.at(-1)
    if (turn && item.kind !== 'you' && turn[0]!.kind !== 'you') turn.push(item)
    else turns.push([item])
  }
  const read = turns.map((turn, index): ThreadMessageLike => ({
    id: turn[0]!.id,
    role: turn[0]!.kind === 'you' ? 'user' : 'assistant',
    createdAt: dateOf(turn[0]!.at),
    content: turn.map(item => partOf(item, isWorking && index === turns.length - 1)),
  }))
  const unread = stillWaiting(items, waiting).map(({ id, text }): ThreadMessageLike => ({
    id: `waiting-${id}`,
    role: 'user',
    content: [{ type: 'text', text }],
    metadata: { custom: { isWaiting: true } },
  }))
  return [...read, ...unread]
}
