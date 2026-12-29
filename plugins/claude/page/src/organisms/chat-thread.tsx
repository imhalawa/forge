import {
  ActionBarPrimitive, AssistantRuntimeProvider, MessagePrimitive, ThreadPrimitive, useExternalStoreRuntime,
  useAuiState, type ThreadMessageLike,
} from '@assistant-ui/react'
import { Accordion, AccordionHeader, AccordionItem, AccordionPanel, Button } from '@fluentui/react-components'
import { ArrowDownRegular, CopyRegular, DeleteRegular, EditRegular } from '@fluentui/react-icons'
import { Announce, clockOrDay, IconButton, Markdown, StandingIcon, Words } from '@imhalawa/forge-web/ui'
import { type PropsWithChildren, useEffect, useMemo, useRef } from 'react'

import { saidNews, type ShownCall, threadOf, withPartial } from '../domain/chat-thread'
import type { OpenChat } from '../hooks/use-chat'
import { ToolCard } from '../molecules/tool-card'

type Props = { chat: OpenChat; isWorking: boolean; doing?: string; asker: string }

const YourWords = ({ text }: { text: string }) => <p className="lines-kept"><Words text={text} /></p>

const AgentWords = ({ text }: { text: string }) => <Markdown text={text} />

const Thought = ({ text }: { text: string }) => (
  <Accordion className="thought" collapsible>
    <AccordionItem value="thought">
      <AccordionHeader size="small">Thinking</AccordionHeader>
      <AccordionPanel collapseMotion={null}><Markdown text={text} /></AccordionPanel>
    </AccordionItem>
  </Accordion>
)

const YourMessage = ({ asker, chat }: { asker: string; chat: OpenChat }) => {
  const id = useAuiState(state => state.message.id)
  const unread = chat.waiting.find(one => `waiting-${one.id}` === id)
  const isWaiting = useAuiState(state => state.message.metadata.custom.isWaiting === true)
  const at = useAuiState(state => state.message.createdAt)
  const words = isWaiting ? `${asker}, not read by the agent yet` : `${asker} ${clockOrDay(at?.toISOString())}`
  return (
    <MessagePrimitive.Root className="message yours">
      <span className={isWaiting ? 'muted message-head' : 'sr-only'}>{words}</span>
      <MessagePrimitive.Parts components={{ Text: YourWords }} />
      {unread && (
        <span className="message-actions">
          <IconButton icon={<EditRegular />} label="Edit this message" onPress={() => void chat.editWaiting(unread)} />
          <IconButton icon={<DeleteRegular />} label="Take this message back"
            onPress={() => void chat.takeBack(unread.id)} />
        </span>
      )}
    </MessagePrimitive.Root>
  )
}

const MOST_LOOSE_CALLS = 3

const Call = ({ artifact }: { artifact?: unknown }) => <ToolCard call={artifact as ShownCall} />

type Grouped = PropsWithChildren<{ startIndex: number; endIndex: number }>

const Calls = ({ startIndex, endIndex, children }: Grouped) => {
  const amount = endIndex - startIndex + 1
  const failed = useAuiState(state => state.message.content.slice(startIndex, endIndex + 1)
    .filter(part => part.type === 'tool-call' && (part.artifact as ShownCall).state === 'failed').length)
  const isRunning = useAuiState(state => state.message.content.slice(startIndex, endIndex + 1)
    .some(part => part.type === 'tool-call' && (part.artifact as ShownCall).state === 'running'))
  const hasPlan = useAuiState(state => state.message.content.slice(startIndex, endIndex + 1)
    .some(part => part.type === 'tool-call' && (part.artifact as ShownCall).plannedText !== undefined))
  if (amount <= MOST_LOOSE_CALLS) return children
  return (
    <Accordion className="tool-group" collapsible defaultOpenItems={isRunning || hasPlan ? ['calls'] : []}>
      <AccordionItem value="calls">
        <AccordionHeader size="small">
          {amount} tool calls{failed > 0 && <span className="bad">{failed} failed</span>}
        </AccordionHeader>
        <AccordionPanel collapseMotion={null}>{children}</AccordionPanel>
      </AccordionItem>
    </Accordion>
  )
}

const PARTS = { Text: AgentWords, Reasoning: Thought, ToolGroup: Calls, tools: { Fallback: Call } }

const AgentMessage = () => {
  const at = useAuiState(state => state.message.createdAt)
  const hasWords = useAuiState(state => state.message.content.some(part => part.type === 'text'))
  const isEmpty = useAuiState(state => state.message.content.length === 0)
  if (isEmpty) return null
  return (
    <MessagePrimitive.Root className="message">
      <span className="muted message-head">Agent {clockOrDay(at?.toISOString())}</span>
      <MessagePrimitive.Parts components={PARTS} />
      {hasWords && (
        <ActionBarPrimitive.Root className="message-actions">
          <ActionBarPrimitive.Copy asChild>
            <Button appearance="subtle" size="small" icon={<CopyRegular />} aria-label="Copy the reply"
              title="Copy the reply" />
          </ActionBarPrimitive.Copy>
        </ActionBarPrimitive.Root>
      )}
    </MessagePrimitive.Root>
  )
}

const asIs = (message: ThreadMessageLike): ThreadMessageLike => message

export const ChatThread = ({ chat, isWorking, doing, asker }: Props) => {
  const view = useRef<HTMLDivElement>(null)
  const messages = useMemo(() => threadOf(withPartial(chat.items, chat.partial), chat.waiting, isWorking),
    [chat.items, chat.partial, chat.waiting, isWorking])
  useEffect(() => {
    view.current?.scrollTo(0, view.current.scrollHeight)
  }, [chat.waiting.length])
  const runtime = useExternalStoreRuntime({
    messages,
    convertMessage: asIs,
    isRunning: isWorking,
    onNew: async () => {},
  })
  const message = ({ message: { role } }: { message: { role: string } }) =>
    role === 'user' ? <YourMessage asker={asker} chat={chat} /> : <AgentMessage />
  const news = useMemo(() => (chat.isRead ? saidNews(chat.items) : undefined), [chat.isRead, chat.items])
  return (
    <AssistantRuntimeProvider runtime={runtime}>
      <Announce entries={news} />
      <ThreadPrimitive.Root className="thread">
        <ThreadPrimitive.Viewport ref={view} className="messages" tabIndex={0} aria-label="Messages">
          {chat.isRead && chat.items.length === 0 && chat.waiting.length === 0 && (
            <p className="muted">No messages yet.</p>
          )}
          <ThreadPrimitive.Messages>{message}</ThreadPrimitive.Messages>
          {doing !== undefined && (
            <p className="doing">
              <StandingIcon standing="working" /><span className="cut" title={doing}>{doing}</span>
            </p>
          )}
          <ThreadPrimitive.ViewportFooter className="to-latest">
            <ThreadPrimitive.ScrollToBottom asChild>
              <Button shape="circular" size="small" icon={<ArrowDownRegular />} aria-label="Go to the latest message"
                title="Go to the latest message" />
            </ThreadPrimitive.ScrollToBottom>
          </ThreadPrimitive.ViewportFooter>
        </ThreadPrimitive.Viewport>
      </ThreadPrimitive.Root>
    </AssistantRuntimeProvider>
  )
}
