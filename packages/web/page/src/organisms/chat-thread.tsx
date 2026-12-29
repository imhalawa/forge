import {
  ActionBarPrimitive, AssistantRuntimeProvider, MessagePrimitive, ThreadPrimitive, useExternalStoreRuntime,
  useAuiState, type ThreadMessageLike,
} from '@assistant-ui/react'
import { Accordion, AccordionHeader, AccordionItem, AccordionPanel, Button } from '@fluentui/react-components'
import { ArrowDownRegular, CopyRegular } from '@fluentui/react-icons'
import type { ReactNode } from 'react'

import { Markdown } from '../atoms/markdown'
import { StandingIcon } from '../atoms/standing'
import { Words } from '../atoms/words'
import { type ChatItem, clockOrDay } from '../domain/chat'
import { threadOf } from '../domain/chat-thread'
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

const YourMessage = ({ asker }: { asker: string }) => {
  const isWaiting = useAuiState(state => state.message.metadata.custom.isWaiting === true)
  const at = useAuiState(state => state.message.createdAt)
  const words = isWaiting ? `${asker}, not read by the agent yet` : `${asker} ${clockOrDay(at?.toISOString())}`
  return (
    <MessagePrimitive.Root className="message yours">
      <span className={isWaiting ? 'muted message-head' : 'sr-only'}>{words}</span>
      <MessagePrimitive.Parts components={{ Text: YourWords }} />
    </MessagePrimitive.Root>
  )
}

const AgentMessage = ({ isWorking }: { isWorking: boolean }) => {
  const at = useAuiState(state => state.message.createdAt)
  const hasWords = useAuiState(state => state.message.content.some(part => part.type === 'text'))
  const Call = ({ artifact }: { artifact?: unknown }) => (
    <ToolCard call={artifact as ChatItem} isWorking={isWorking} />
  )
  return (
    <MessagePrimitive.Root className="message">
      <span className="muted message-head">Agent {clockOrDay(at?.toISOString())}</span>
      <MessagePrimitive.Parts components={{ Text: AgentWords, Reasoning: Thought, tools: { Fallback: Call } }} />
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
  const runtime = useExternalStoreRuntime({
    messages: threadOf(chat.items, chat.waiting),
    convertMessage: asIs,
    isRunning: isWorking,
    onNew: async () => {},
  })
  const message = ({ message: { role } }: { message: { role: string } }): ReactNode =>
    role === 'user' ? <YourMessage asker={asker} /> : <AgentMessage isWorking={isWorking} />
  return (
    <AssistantRuntimeProvider runtime={runtime}>
      <ThreadPrimitive.Root className="thread">
        <ThreadPrimitive.Viewport className="messages" tabIndex={0} aria-label="Messages">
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
