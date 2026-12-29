import { Button, Dropdown, Option, Textarea } from '@fluentui/react-components'
import { DismissRegular, SendRegular, StopRegular } from '@fluentui/react-icons'
import { type KeyboardEvent, type ReactNode, type RefObject, useEffect, useRef } from 'react'
import type { Session } from '@imhalawa/forge-sdk/work/session'

import { IconButton, PressButton } from '../atoms/press-button'
import { Standing } from '../atoms/standing'
import { doingNow } from '../domain/chat'
import { shortPath } from '../domain/chat-thread'
import { chatKey, withCommandKey } from '../domain/keys'
import type { Press } from '../hooks/use-actions'
import { useAttach } from '../hooks/use-attach'
import { useMention } from '../hooks/use-mention'
import type { OpenChat } from '../hooks/use-chat'
import { ActionButtons } from '../molecules/action-buttons'
import { AttachButton } from '../molecules/attach-button'
import { ChatPlace, NestButton } from '../molecules/chat-place'
import { PlanList } from '../molecules/plan-list'
import { ProblemNotice } from '../molecules/problem-notice'
import { ChatThread } from './chat-thread'

type Props = {
  sessions: Session[]
  everyone: Session[]
  session?: Session
  chat: OpenChat
  isBusy: boolean
  press: Press
  asked: number
  onPick: (address: string) => void
  onStart: () => void
  isOnAddress: boolean
  onClose?: () => void
  tabs?: ReactNode
}

const nameOf = ({ node, isGone }: Session): string => (isGone ? `${node.label} (stopped)` : node.label)

type FormProps = { session: Session; chat: OpenChat; field: RefObject<HTMLTextAreaElement | null>; press: Press }

const STOP_REPLY = { label: 'Stop this reply', command: 'interrupt-session' }

const MessageForm = ({ session, chat, field, press }: FormProps) => {
  const send = () => void chat.send()
  const files = useAttach(chat.attached)
  const mention = useMention(session.address, chat.draft, chat.write)
  const canSend = !chat.isSending && !files.isAttaching && chat.draft.trim() !== ''
  const sendWords = chat.isSending ? 'Sending' : 'Send'
  const sendOnKeys = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (mention.take(event)) return
    const action = chatKey({
      key: event.key, metaKey: event.metaKey, ctrlKey: event.ctrlKey, shiftKey: event.shiftKey,
      isComposing: event.nativeEvent.isComposing,
    })
    if (!action) return
    event.preventDefault()
    if (action === 'send') {
      if (canSend) send()
      return
    }
    const box = event.currentTarget
    box.setRangeText('\n', box.selectionStart, box.selectionEnd, 'end')
    chat.write(box.value)
  }
  return (
    <form className="chat-form" onSubmit={event => event.preventDefault()}>
      <ProblemNotice problem={chat.problem} />
      {session.isGone && <span className="muted">Sending wakes this agent up</span>}
      {files.problem && <span className="bad">Not attached: {files.problem}</span>}
      {mention.offered.length > 0 && (
        <div className="mentions" role="listbox" aria-label="Suggestions">
          {mention.offered.map((file, index) => (
            <Button key={file} size="small" appearance="subtle" role="option" aria-selected={index === mention.current}
              onClick={() => mention.pick(file)}>{file}</Button>
          ))}
        </div>
      )}
      <div className="chat-send" {...files.drops}>
        <Textarea ref={field} className="chat-field" rows={1} aria-label="Your message"
          placeholder={`Message (${withCommandKey('Enter')} for a new line)`}
          value={chat.draft} onKeyDown={sendOnKeys} onChange={(_event, data) => chat.write(data.value)} />
        <AttachButton isBusy={files.isAttaching} onFiles={chosen => void files.attach(chosen)} />
        {session.standing === 'working' && (
          <IconButton icon={<StopRegular />} label={STOP_REPLY.label}
            onPress={() => press(STOP_REPLY, session.address)} />
        )}
        <Button appearance="primary" size="small" icon={<SendRegular />} disabledFocusable={!canSend} onClick={send}
          aria-label={sendWords} title={sendWords} />
      </div>
    </form>
  )
}

export const ChatPane = (props: Props) => {
  const { asked, sessions, everyone, session, chat, isBusy, press, onPick, onStart, onClose, isOnAddress, tabs } = props
  const field = useRef<HTMLTextAreaElement>(null)
  const last = chat.items.at(-1)
  const isWorking = session?.standing === 'working'
  const plan = chat.items.findLast(item => item.plan)?.plan
  const lastSaid = chat.items.findLast(item => item.kind === 'you' || item.kind === 'agent')
  const doing = isWorking && !(last?.kind === 'tool' && !last.isDone) ? doingNow(chat.steps, lastSaid?.at) : undefined

  useEffect(() => {
    if (asked > 0) field.current?.focus()
  }, [asked])

  const close = onClose
    && <IconButton icon={<DismissRegular fontSize={16} />} label="Close the chat" onPress={onClose} />

  if (!session) {
    return (
      <aside className="chat" aria-label="Chat">
        {tabs}
        <header className="panel-head"><h2>Chat</h2><span className="chat-close">{close}</span></header>
        <div className="chat-empty">
          <p className="muted">
            {isOnAddress ? 'No agent works in this folder.' : 'There is no agent to talk to yet.'}
          </p>
          <PressButton onPress={onStart}>Start new work</PressButton>
        </div>
      </aside>
    )
  }

  const asker = session.isSubAgent ? 'Its agent' : 'You'
  return (
    <aside className="chat" aria-label="Chat">
      {tabs}
      <header className="chat-head">
        <div className="chat-choice">
          <Dropdown className="chat-names" appearance="underline" aria-label="Chat with" value={nameOf(session)}
            selectedOptions={[session.address]} onOptionSelect={(_event, data) => onPick(data.optionValue ?? '')}>
            {sessions.map(one => <Option key={one.address} value={one.address}>{nameOf(one)}</Option>)}
          </Dropdown>
          <NestButton session={session} everyone={everyone} press={press} />
          <span className="chat-close">{close}</span>
        </div>
        <div className="chat-facts">
          <Standing standing={session.standing} words={session.node.state} />
          {session.folder && (
            <span className="muted code-text cut chat-folder" title={session.folder}>
              {shortPath(session.folder)}
            </span>
          )}
          <ActionButtons actions={session.node.actions} address={session.address} isBusy={isBusy} press={press} />
        </div>
        <ChatPlace session={session} everyone={everyone} onPick={onPick} />
      </header>
      {plan && <PlanList steps={plan} />}
      <ChatThread key={session.address} chat={chat} isWorking={isWorking} doing={doing} asker={asker} />
      {session.standing === 'needsYou' && (
        <p className="chat-form bad" role="status">The agent waits on you. Answer it in its own terminal.</p>
      )}
      {session.isSubAgent
        ? <p className="chat-form muted">A sub-agent takes no messages. Write to the agent it is part of.</p>
        : <MessageForm session={session} chat={chat} field={field} press={press} />}
    </aside>
  )
}
