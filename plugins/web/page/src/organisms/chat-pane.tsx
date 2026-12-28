import { Dropdown, Option } from '@fluentui/react-components'
import { DismissRegular } from '@fluentui/react-icons'
import { type KeyboardEvent, type RefObject, useEffect, useRef } from 'react'

import { IconButton, PressButton } from '../atoms/press-button'
import { Standing } from '../atoms/standing'
import { Words } from '../atoms/words'
import { clockOrDay } from '../domain/chat'
import type { Session } from '../domain/session'
import type { Press } from '../hooks/use-actions'
import type { OpenChat } from '../hooks/use-chat'
import { ActionButtons } from '../molecules/action-buttons'
import { ChatPlace } from '../molecules/chat-place'
import { ProblemNotice } from '../molecules/problem-notice'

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
  isReviewing: boolean
  onClose: () => void
}

const shortFolder = (folder: string): string => folder.split('/').filter(Boolean).slice(-2).join('/')

const nameOf = ({ node, isGone }: Session): string => (isGone ? `${node.label} (stopped)` : node.label)

const Message = ({ who, at, text }: { who: string; at?: string; text: string }) => (
  <li className="message" data-from={who}>
    <span className="muted message-head"><span>{who}</span><span>{clockOrDay(at)}</span></span>
    <p className="lines-kept"><Words text={text} /></p>
  </li>
)

type FormProps = { session: Session; chat: OpenChat; field: RefObject<HTMLTextAreaElement | null> }

const MessageForm = ({ session, chat, field }: FormProps) => {
  const sendOnKeys = (event: KeyboardEvent) => {
    if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) void chat.send()
  }
  return (
    <form className="chat-form" onSubmit={event => event.preventDefault()}>
      <ProblemNotice problem={chat.problem} />
      <label htmlFor="message">Your message</label>
      <textarea id="message" ref={field} className="field" rows={3} value={chat.draft} onKeyDown={sendOnKeys}
        onChange={event => chat.write(event.target.value)} />
      <div className="chat-send">
        {session.isGone && <span className="muted">Sending wakes this agent up</span>}
        <PressButton isMain isDisabled={chat.isSending || !chat.draft.trim()} onPress={() => void chat.send()}>
          {chat.isSending ? 'Sending' : 'Send'}
        </PressButton>
      </div>
    </form>
  )
}

export const ChatPane = (props: Props) => {
  const { asked, sessions, everyone, session, chat, isBusy, press, onPick, onStart, onClose, isReviewing } = props
  const field = useRef<HTMLTextAreaElement>(null)
  const list = useRef<HTMLUListElement>(null)
  const amount = chat.messages.length + chat.waiting.length
  useEffect(() => {
    list.current?.scrollTo(0, list.current.scrollHeight)
  }, [session?.address, amount])

  useEffect(() => {
    if (asked > 0) field.current?.focus()
  }, [asked])

  const close = <IconButton icon={<DismissRegular fontSize={16} />} label="Close the chat" onPress={onClose} />

  if (!session) {
    return (
      <aside className="chat" aria-label="Chat">
        <header className="panel-head"><h2>Chat</h2><span className="chat-close">{close}</span></header>
        <div className="chat-empty">
          <p className="muted">
            {isReviewing ? 'No agent works in this folder.' : 'There is no agent to talk to yet.'}
          </p>
          <PressButton onPress={onStart}>Start an agent</PressButton>
        </div>
      </aside>
    )
  }

  const asker = session.isSubAgent ? 'Its agent' : 'You'
  return (
    <aside className="chat" aria-label="Chat">
      <header className="chat-head">
        <div className="chat-choice">
          <Dropdown className="chat-names" aria-label="Chat with" value={nameOf(session)}
            selectedOptions={[session.address]} onOptionSelect={(_event, data) => onPick(data.optionValue ?? '')}>
            {sessions.map(one => <Option key={one.address} value={one.address}>{nameOf(one)}</Option>)}
          </Dropdown>
          <span className="chat-close">{close}</span>
        </div>
        <div className="chat-facts">
          <Standing standing={session.standing} words={session.node.state} />
          <ActionButtons actions={session.node.actions} address={session.address} isBusy={isBusy} press={press} />
        </div>
        <ChatPlace session={session} everyone={everyone} press={press} onPick={onPick} />
        {session.folder && (
          <p className="muted code-text cut" title={session.folder}>{shortFolder(session.folder)}</p>
        )}
      </header>
      <ul className="messages" ref={list} tabIndex={0} aria-label="Messages">
        {chat.messages.map(({ from, text, at }, index) => (
          <Message key={index} who={from === 'you' ? asker : 'Agent'} at={at} text={text} />
        ))}
        {chat.isRead && amount === 0 && <li className="muted">No messages yet.</li>}
        {chat.waiting.map(({ id, text }) => (
          <li key={`waiting-${id}`} className="message" data-from="You">
            <span className="muted">You, not read by the agent yet</span>
            <p className="lines-kept">{text}</p>
          </li>
        ))}
      </ul>
      {session.isSubAgent
        ? <p className="chat-form muted">A sub-agent takes no messages. Write to the agent it is part of.</p>
        : <MessageForm session={session} chat={chat} field={field} />}
    </aside>
  )
}
